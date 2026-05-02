"""
Training Pipeline
==================
Multi-task loss + training loop with early stopping and evaluation metrics.

Loss breakdown
--------------
  L_total = λ1·L_score + λ2·L_tier + λ3·L_sub + λ4·L_protocol

  L_score    : MSE on virality score (0–100)
  L_tier     : CrossEntropy on tier class (5-way)
  L_sub      : BCE on 4 sub-scores (hook, rhythm, visual, seo)
  L_protocol : CrossEntropy on popular / emotional / curiosity protocol ids

Evaluation metrics
------------------
  - MAE  on virality score
  - R²   on virality score
  - Tier accuracy
  - Sub-score MAE per dimension
  - Protocol top-3 accuracy
"""

import math
import time
from pathlib import Path
from typing import Dict, Optional, Tuple

import numpy as np
import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import DataLoader

from models.virality_model import ViralityAnalyzer


# ──────────────────────────────────────────────────────────────
# LOSS
# ──────────────────────────────────────────────────────────────

class ViralityLoss(nn.Module):
    """
    Multi-task loss for the virality analyser.
    All lambdas are tunable via the config.
    """

    def __init__(
        self,
        lambda_score: float    = 1.0,
        lambda_tier: float     = 0.5,
        lambda_sub: float      = 0.4,
        lambda_protocol: float = 0.3,
        label_smoothing: float = 0.05,
    ):
        super().__init__()
        self.lam_score    = lambda_score
        self.lam_tier     = lambda_tier
        self.lam_sub      = lambda_sub
        self.lam_protocol = lambda_protocol

        self.mse        = nn.MSELoss()
        self.bce        = nn.BCELoss()
        self.ce_tier    = nn.CrossEntropyLoss(label_smoothing=label_smoothing)
        self.ce_proto   = nn.CrossEntropyLoss(label_smoothing=label_smoothing)

    def forward(
        self,
        preds: Dict[str, torch.Tensor],
        targets: Dict[str, torch.Tensor],
    ) -> Tuple[torch.Tensor, Dict[str, float]]:

        score_pred = preds["virality_score"] / 100.0          # [0,1]
        score_tgt  = targets["virality_score"] / 100.0

        L_score = self.mse(score_pred, score_tgt)
        L_tier  = self.ce_tier(preds["tier_logits"], targets["tier"])

        sub_pred = torch.cat([
            preds["hook_score"], preds["rhythm_score"],
            preds["visual_hier_score"], preds["seo_score"],
        ], dim=1)
        sub_tgt = torch.cat([
            targets["hook_score"], targets["rhythm_score"],
            targets["visual_score"], targets["seo_score"],
        ], dim=1)
        L_sub = self.bce(sub_pred, sub_tgt)

        # protocol_logits: (B, 3, P)
        B, _, P = preds["protocol_logits"].shape
        L_proto = (
            self.ce_proto(preds["protocol_logits"][:, 0], targets["caption_id"])
          + self.ce_proto(preds["protocol_logits"][:, 1], targets["emotional_id"])
          + self.ce_proto(preds["protocol_logits"][:, 2], targets["curiosity_id"])
        ) / 3.0

        total = (
            self.lam_score    * L_score
          + self.lam_tier     * L_tier
          + self.lam_sub      * L_sub
          + self.lam_protocol * L_proto
        )

        breakdown = {
            "loss_score":    L_score.item(),
            "loss_tier":     L_tier.item(),
            "loss_sub":      L_sub.item(),
            "loss_protocol": L_proto.item(),
        }
        return total, breakdown


# ──────────────────────────────────────────────────────────────
# METRICS
# ──────────────────────────────────────────────────────────────

def compute_metrics(
    all_preds: Dict[str, np.ndarray],
    all_tgts:  Dict[str, np.ndarray],
) -> Dict[str, float]:
    """Compute evaluation metrics over a full split."""
    scores_p = all_preds["virality_score"].ravel()
    scores_t = all_tgts["virality_score"].ravel()

    mae     = float(np.abs(scores_p - scores_t).mean())
    ss_res  = float(((scores_t - scores_p) ** 2).sum())
    ss_tot  = float(((scores_t - scores_t.mean()) ** 2).sum())
    r2      = 1.0 - (ss_res / (ss_tot + 1e-8))

    tier_acc = float((all_preds["tier"] == all_tgts["tier"]).mean())

    def sub_mae(key_p, key_t):
        return float(np.abs(all_preds[key_p] - all_tgts[key_t]).mean())

    def top3_acc(logits, targets):
        top3 = np.argsort(logits, axis=1)[:, -3:]
        return float(np.any(top3 == targets[:, None], axis=1).mean())

    return {
        "mae":                 mae,
        "r2":                  r2,
        "tier_accuracy":       tier_acc,
        "hook_mae":            sub_mae("hook_score",   "hook_score"),
        "rhythm_mae":          sub_mae("rhythm_score", "rhythm_score"),
        "visual_mae":          sub_mae("visual_score", "visual_score"),
        "seo_mae":             sub_mae("seo_score",    "seo_score"),
        "caption_top3_acc":    top3_acc(all_preds["caption_logits"],   all_tgts["caption_id"]),
        "emotional_top3_acc":  top3_acc(all_preds["emotional_logits"], all_tgts["emotional_id"]),
        "curiosity_top3_acc":  top3_acc(all_preds["curiosity_logits"], all_tgts["curiosity_id"]),
    }


# ──────────────────────────────────────────────────────────────
# TRAINING LOOP
# ──────────────────────────────────────────────────────────────

class Trainer:
    def __init__(
        self,
        model: ViralityAnalyzer,
        train_loader: DataLoader,
        val_loader:   DataLoader,
        device: str            = "cuda",
        lr: float              = 3e-4,
        weight_decay: float    = 1e-4,
        epochs: int            = 40,
        patience: int          = 7,
        checkpoint_dir: str    = "checkpoints",
        loss_kwargs: Optional[Dict] = None,
    ):
        self.model      = model.to(device)
        self.train_dl   = train_loader
        self.val_dl     = val_loader
        self.device     = device
        self.epochs     = epochs
        self.patience   = patience
        self.ckpt_dir   = Path(checkpoint_dir)
        self.ckpt_dir.mkdir(parents=True, exist_ok=True)

        self.criterion  = ViralityLoss(**(loss_kwargs or {}))
        self.optimizer  = optim.AdamW(model.parameters(), lr=lr,
                                      weight_decay=weight_decay)
        self.scheduler  = optim.lr_scheduler.CosineAnnealingLR(
            self.optimizer, T_max=epochs, eta_min=lr * 0.01
        )

    # ── single-pass helpers ──────────────────────────────────

    def _to_device(self, batch: Dict) -> Dict:
        return {
            k: (v.to(self.device) if isinstance(v, torch.Tensor) else v)
            for k, v in batch.items()
        }

    def _forward(self, batch: Dict) -> Tuple[Dict, Dict]:
        img   = batch.get("image")
        vid   = batch.get("video")
        aud   = batch.get("audio")
        return self.model(image=img, video=vid, audio=aud), batch

    def _collect_numpy(self, preds: Dict, batch: Dict, store_p: Dict, store_t: Dict):
        """Accumulate predictions and targets for metric computation."""
        def np_(t):
            return t.detach().cpu().numpy() if t is not None else None

        p_score = np_(preds["virality_score"])
        p_tier  = np_(preds["tier_logits"].argmax(dim=1))
        p_hook  = np_(preds["hook_score"])
        p_rhy   = np_(preds["rhythm_score"])
        p_vis   = np_(preds["visual_hier_score"])
        p_seo   = np_(preds["seo_score"])
        p_cap   = np_(preds["protocol_logits"][:, 0])
        p_emo   = np_(preds["protocol_logits"][:, 1])
        p_cur   = np_(preds["protocol_logits"][:, 2])

        for key, arr in [
            ("virality_score", p_score), ("tier", p_tier),
            ("hook_score", p_hook), ("rhythm_score", p_rhy),
            ("visual_score", p_vis), ("seo_score", p_seo),
            ("caption_logits", p_cap), ("emotional_logits", p_emo),
            ("curiosity_logits", p_cur),
        ]:
            store_p.setdefault(key, []).append(arr)

        for key in ["virality_score", "tier", "hook_score", "rhythm_score",
                    "visual_score", "seo_score", "caption_id", "emotional_id",
                    "curiosity_id"]:
            if key in batch and batch[key] is not None:
                store_t.setdefault(key, []).append(np_(batch[key]))

    # ── epoch loops ──────────────────────────────────────────

    def train_epoch(self) -> float:
        self.model.train()
        total_loss = 0.0
        for batch in self.train_dl:
            batch = self._to_device(batch)
            preds, _ = self._forward(batch)
            loss, _  = self.criterion(preds, batch)

            self.optimizer.zero_grad()
            loss.backward()
            nn.utils.clip_grad_norm_(self.model.parameters(), max_norm=1.0)
            self.optimizer.step()
            total_loss += loss.item()

        return total_loss / max(len(self.train_dl), 1)

    @torch.no_grad()
    def val_epoch(self) -> Tuple[float, Dict]:
        self.model.eval()
        total_loss = 0.0
        store_p: Dict = {}
        store_t: Dict = {}

        for batch in self.val_dl:
            batch    = self._to_device(batch)
            preds, _ = self._forward(batch)
            loss, _  = self.criterion(preds, batch)
            total_loss += loss.item()
            self._collect_numpy(preds, batch, store_p, store_t)

        # Concatenate all batches
        np_p = {k: np.concatenate(v).ravel() if v[0].ndim == 1
                   else np.concatenate(v) for k, v in store_p.items()}
        np_t = {k: np.concatenate(v).ravel() for k, v in store_t.items()}

        metrics = compute_metrics(np_p, np_t)
        return total_loss / max(len(self.val_dl), 1), metrics

    # ── main train ───────────────────────────────────────────

    def train(self) -> None:
        best_val_loss = math.inf
        no_improve    = 0

        for epoch in range(1, self.epochs + 1):
            t0 = time.time()
            train_loss = self.train_epoch()
            val_loss, metrics = self.val_epoch()
            self.scheduler.step()
            elapsed = time.time() - t0

            print(
                f"Epoch {epoch:03d}/{self.epochs} | "
                f"Train {train_loss:.4f} | Val {val_loss:.4f} | "
                f"MAE {metrics['mae']:.2f} | R² {metrics['r2']:.3f} | "
                f"TierAcc {metrics['tier_accuracy']:.3f} | "
                f"t {elapsed:.1f}s"
            )

            if val_loss < best_val_loss:
                best_val_loss = val_loss
                no_improve    = 0
                ckpt_path     = self.ckpt_dir / "best_model.pt"
                torch.save({"epoch": epoch, "model": self.model.state_dict(),
                            "val_loss": val_loss, "metrics": metrics}, ckpt_path)
                print(f"  ✓ Saved best checkpoint → {ckpt_path}")
            else:
                no_improve += 1
                if no_improve >= self.patience:
                    print(f"  Early stopping after {epoch} epochs.")
                    break

        print(f"\nTraining complete. Best val loss: {best_val_loss:.4f}")


# ──────────────────────────────────────────────────────────────
# ENTRY POINT
# ──────────────────────────────────────────────────────────────

def run_training(config: Dict) -> None:
    """
    config keys:
        metadata_csv, data_root, batch_size, num_workers,
        embed_dim, lr, weight_decay, epochs, patience,
        checkpoint_dir, device
    """
    from training.dataset import build_dataloaders

    device = config.get("device", "cuda" if torch.cuda.is_available() else "cpu")
    print(f"Using device: {device}")

    train_dl, val_dl, _ = build_dataloaders(
        metadata_csv = config["metadata_csv"],
        data_root    = config["data_root"],
        batch_size   = config.get("batch_size", 16),
        num_workers  = config.get("num_workers", 4),
    )

    model = ViralityAnalyzer(embed_dim=config.get("embed_dim", 512))
    print(f"Model parameters: {sum(p.numel() for p in model.parameters()):,}")

    trainer = Trainer(
        model          = model,
        train_loader   = train_dl,
        val_loader     = val_dl,
        device         = device,
        lr             = config.get("lr", 3e-4),
        weight_decay   = config.get("weight_decay", 1e-4),
        epochs         = config.get("epochs", 40),
        patience       = config.get("patience", 7),
        checkpoint_dir = config.get("checkpoint_dir", "checkpoints"),
    )
    trainer.train()


if __name__ == "__main__":
    run_training({
        "metadata_csv":   "data/metadata.csv",
        "data_root":      "data",
        "batch_size":     16,
        "num_workers":    4,
        "embed_dim":      512,
        "lr":             3e-4,
        "weight_decay":   1e-4,
        "epochs":         40,
        "patience":       7,
        "checkpoint_dir": "checkpoints",
    })
