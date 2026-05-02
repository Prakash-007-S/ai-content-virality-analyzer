"""
Dataset Structure & DataLoader
================================
Expects the following directory layout:

  data/
  ├── metadata.csv        ← virality labels + media paths
  ├── images/             ← *.jpg / *.png
  ├── videos/             ← *.mp4 / *.mov
  └── audio/              ← *.mp3 / *.wav

metadata.csv columns
---------------------
  file_path      : relative path to the media file
  virality_score : float  [0, 100]
  tier           : int    {0=Flop, 1=Low, 2=Medium, 3=High, 4=Viral}
  hook_score     : float  [0, 1]
  rhythm_score   : float  [0, 1]
  visual_score   : float  [0, 1]
  seo_score      : float  [0, 1]
  caption_id     : int    caption prototype index for "popular captions"
  emotional_id   : int    emotional protocol class
  curiosity_id   : int    curiosity protocol class

If you do not yet have a labelled dataset, the synthetic generator at the
bottom of this file will create one for initial smoke-testing.
"""

import os
import random
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np
import pandas as pd
import torch
from torch.utils.data import DataLoader, Dataset, WeightedRandomSampler

from features.feature_extraction import MediaFeatureExtractor


# ──────────────────────────────────────────────────────────────
# DATASET
# ──────────────────────────────────────────────────────────────

class ViralityDataset(Dataset):
    """
    Multi-modal virality dataset.

    Each item returns a dict with:
        image_tensor  | video_tensor | audio_tensor  (depending on media type)
        virality_score, tier, hook_score, rhythm_score,
        visual_score, seo_score, caption_id, emotional_id, curiosity_id
    """

    def __init__(
        self,
        metadata_csv: str,
        data_root: str,
        split: str = "train",       # "train" | "val" | "test"
        val_frac: float = 0.1,
        test_frac: float = 0.1,
        seed: int = 42,
    ):
        self.root    = Path(data_root)
        self.extractor = MediaFeatureExtractor()

        df = pd.read_csv(metadata_csv)
        df = df.sample(frac=1, random_state=seed).reset_index(drop=True)

        n      = len(df)
        n_test = int(n * test_frac)
        n_val  = int(n * val_frac)
        if split == "test":
            df = df.iloc[:n_test]
        elif split == "val":
            df = df.iloc[n_test : n_test + n_val]
        else:
            df = df.iloc[n_test + n_val :]

        self.df = df.reset_index(drop=True)

    # ── helpers ──────────────────────────────────────────────

    def _load_labels(self, row) -> Dict[str, torch.Tensor]:
        return {
            "virality_score": torch.tensor([row["virality_score"]], dtype=torch.float32),
            "tier":           torch.tensor(int(row["tier"]),         dtype=torch.long),
            "hook_score":     torch.tensor([row["hook_score"]],      dtype=torch.float32),
            "rhythm_score":   torch.tensor([row["rhythm_score"]],    dtype=torch.float32),
            "visual_score":   torch.tensor([row["visual_score"]],    dtype=torch.float32),
            "seo_score":      torch.tensor([row["seo_score"]],       dtype=torch.float32),
            "caption_id":     torch.tensor(int(row["caption_id"]),   dtype=torch.long),
            "emotional_id":   torch.tensor(int(row["emotional_id"]), dtype=torch.long),
            "curiosity_id":   torch.tensor(int(row["curiosity_id"]), dtype=torch.long),
        }

    # ── Dataset interface ─────────────────────────────────────

    def __len__(self) -> int:
        return len(self.df)

    def __getitem__(self, idx: int) -> Dict:
        row       = self.df.iloc[idx]
        file_path = self.root / row["file_path"]
        feats     = self.extractor.extract(file_path)
        labels    = self._load_labels(row)

        item = {**labels}
        media_type = feats.pop("type")

        if media_type == "image":
            item["image"] = feats["tensor"]
        elif media_type == "video":
            item["video"] = feats["tensor"]
        elif media_type == "audio":
            item["audio"] = feats["tensor"]

        return item


# ──────────────────────────────────────────────────────────────
# COLLATE FUNCTION  (handles missing modalities per batch)
# ──────────────────────────────────────────────────────────────

def virality_collate_fn(batch: List[Dict]) -> Dict[str, Optional[torch.Tensor]]:
    """Stack per-modality tensors; leave absent modalities as None."""
    out: Dict = {}
    keys = batch[0].keys()

    for k in keys:
        vals = [b[k] for b in batch if k in b]
        if len(vals) == len(batch):
            out[k] = torch.stack(vals)
        else:
            out[k] = None  # mixed batch — modality absent in some items

    return out


# ──────────────────────────────────────────────────────────────
# DATALOADER FACTORY
# ──────────────────────────────────────────────────────────────

def build_dataloaders(
    metadata_csv: str,
    data_root: str,
    batch_size: int = 16,
    num_workers: int = 4,
    balanced_sampling: bool = True,
) -> Tuple[DataLoader, DataLoader, DataLoader]:

    train_ds = ViralityDataset(metadata_csv, data_root, split="train")
    val_ds   = ViralityDataset(metadata_csv, data_root, split="val")
    test_ds  = ViralityDataset(metadata_csv, data_root, split="test")

    sampler = None
    if balanced_sampling and len(train_ds) > 0:
        tiers   = train_ds.df["tier"].values
        counts  = np.bincount(tiers, minlength=5).astype(float)
        weights = 1.0 / (counts[tiers] + 1e-6)
        sampler = WeightedRandomSampler(weights, len(weights), replacement=True)

    train_loader = DataLoader(
        train_ds, batch_size=batch_size,
        sampler=sampler,
        num_workers=num_workers,
        collate_fn=virality_collate_fn,
        pin_memory=True,
    )
    val_loader = DataLoader(
        val_ds, batch_size=batch_size, shuffle=False,
        num_workers=num_workers,
        collate_fn=virality_collate_fn,
        pin_memory=True,
    )
    test_loader = DataLoader(
        test_ds, batch_size=batch_size, shuffle=False,
        num_workers=num_workers,
        collate_fn=virality_collate_fn,
        pin_memory=True,
    )
    return train_loader, val_loader, test_loader


# ──────────────────────────────────────────────────────────────
# SYNTHETIC DATA GENERATOR  (smoke-test / bootstrapping)
# ──────────────────────────────────────────────────────────────

def generate_synthetic_metadata(
    n_samples: int = 500,
    out_csv: str = "data/metadata.csv",
    seed: int = 0,
) -> None:
    """
    Create a metadata.csv with plausible random labels.
    Use together with your own media files, or generate dummy media via
    the helper below.  This is NOT a substitute for real labelled data.
    """
    rng = np.random.default_rng(seed)
    rows = []
    extensions = ["jpg", "mp4", "mp3"]
    for i in range(n_samples):
        ext   = rng.choice(extensions)
        score = float(rng.beta(2, 5) * 100)           # skewed toward lower scores
        tier  = int(np.clip(score // 20, 0, 4))
        rows.append({
            "file_path":    f"{['images','videos','audio'][['jpg','mp4','mp3'].index(ext)]}/sample_{i:04d}.{ext}",
            "virality_score": round(score, 2),
            "tier":           tier,
            "hook_score":     round(float(rng.random()), 3),
            "rhythm_score":   round(float(rng.random()), 3),
            "visual_score":   round(float(rng.random()), 3),
            "seo_score":      round(float(rng.random()), 3),
            "caption_id":     int(rng.integers(0, 64)),
            "emotional_id":   int(rng.integers(0, 64)),
            "curiosity_id":   int(rng.integers(0, 64)),
        })

    os.makedirs(Path(out_csv).parent, exist_ok=True)
    pd.DataFrame(rows).to_csv(out_csv, index=False)
    print(f"Saved {n_samples} synthetic metadata rows → {out_csv}")
