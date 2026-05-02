"""
Inference Pipeline — Backend Integration
==========================================
Drop this module into your existing Python backend.
Exposes a single class: ViralityInferenceEngine

Usage example (FastAPI / Flask)
--------------------------------
    engine = ViralityInferenceEngine("checkpoints/best_model.pt")

    # From an uploaded file (bytes + extension)
    result = engine.analyze_bytes(file_bytes=b"...", filename="clip.mp4")

    # From a file path already on disk
    result = engine.analyze_file("uploads/post.jpg")

Returns
-------
    {
        "virality_score":   82.4,           # float 0-100
        "virality_tier":    "High",         # str
        "tier_index":       3,              # int 0-4
        "tier_confidence":  0.91,           # float 0-1 (softmax max)
        "hook_score":       0.78,           # float 0-1
        "rhythm_score":     0.65,
        "visual_hier_score":0.82,
        "seo_score":        0.71,
        "popular_caption":  "caption_id_42",   # top predicted caption proto ID
        "viral_protocol":   "protocol_id_17",  # top popular-protocol ID
        "emotional_protocol":"protocol_id_29",
        "curiosity_protocol":"protocol_id_5",
        "media_type":       "video",
        "processing_ms":    143.2,
    }

Caption / Protocol IDs
-----------------------
Map these integer IDs to your application's caption / protocol text via
your own lookup table (see configs/caption_prototypes.json).
"""

import time
from pathlib import Path
from typing import Dict, Optional, Union

import torch
import torch.nn.functional as F

from features.feature_extraction import MediaFeatureExtractor
from models.virality_model import ViralityAnalyzer, ViralityHead

TIER_NAMES = ViralityHead.TIER_NAMES   # ["Flop","Low","Medium","High","Viral"]


class ViralityInferenceEngine:
    """
    Production inference engine. Thread-safe for read operations.
    Instantiate once at server startup; reuse across requests.
    """

    def __init__(
        self,
        checkpoint_path: str,
        embed_dim: int  = 512,
        device: str     = "auto",
    ):
        if device == "auto":
            device = "cuda" if torch.cuda.is_available() else "cpu"
        self.device    = device
        self.extractor = MediaFeatureExtractor()

        self.model = ViralityAnalyzer(embed_dim=embed_dim)
        self._load_checkpoint(checkpoint_path)
        self.model.eval()
        self.model.to(self.device)
        print(f"[ViralityInferenceEngine] Loaded from {checkpoint_path} on {device}")

    # ── checkpoint ───────────────────────────────────────────

    def _load_checkpoint(self, path: str) -> None:
        ckpt = torch.load(path, map_location="cpu", weights_only=True)
        state = ckpt.get("model", ckpt)   # support both raw and wrapped checkpoints
        self.model.load_state_dict(state)

    # ── internal tensor builder ──────────────────────────────

    def _feats_to_inputs(self, feats: Dict) -> Dict[str, Optional[torch.Tensor]]:
        media_type = feats["type"]
        image = video = audio = None

        if media_type == "image":
            image = feats["tensor"].unsqueeze(0).to(self.device)
        elif media_type == "video":
            video = feats["tensor"].unsqueeze(0).to(self.device)
        elif media_type == "audio":
            audio = feats["tensor"].unsqueeze(0).to(self.device)

        return {"image": image, "video": video, "audio": audio, "media_type": media_type}

    # ── output post-processing ───────────────────────────────

    @staticmethod
    def _decode_output(raw: Dict, media_type: str, elapsed_ms: float) -> Dict:
        score       = float(raw["virality_score"].squeeze())
        tier_probs  = F.softmax(raw["tier_logits"], dim=-1).squeeze()
        tier_idx    = int(tier_probs.argmax())
        tier_conf   = float(tier_probs[tier_idx])

        proto_logits = raw["protocol_logits"].squeeze(0)   # (3, P)
        cap_id  = int(proto_logits[0].argmax())
        emo_id  = int(proto_logits[1].argmax())
        cur_id  = int(proto_logits[2].argmax())

        return {
            "virality_score":     round(score, 2),
            "virality_tier":      TIER_NAMES[tier_idx],
            "tier_index":         tier_idx,
            "tier_confidence":    round(tier_conf, 4),
            "hook_score":         round(float(raw["hook_score"].squeeze()), 4),
            "rhythm_score":       round(float(raw["rhythm_score"].squeeze()), 4),
            "visual_hier_score":  round(float(raw["visual_hier_score"].squeeze()), 4),
            "seo_score":          round(float(raw["seo_score"].squeeze()), 4),
            "popular_caption":    f"caption_id_{cap_id}",
            "viral_protocol":     f"protocol_id_{cap_id}",
            "emotional_protocol": f"protocol_id_{emo_id}",
            "curiosity_protocol": f"protocol_id_{cur_id}",
            "media_type":         media_type,
            "processing_ms":      round(elapsed_ms, 1),
        }

    # ── public API ───────────────────────────────────────────

    @torch.no_grad()
    def analyze_file(self, file_path: Union[str, Path]) -> Dict:
        """Analyse a media file already saved on disk."""
        t0    = time.perf_counter()
        feats = self.extractor.extract(file_path)
        inp   = self._feats_to_inputs(feats)

        raw = self.model(
            image=inp["image"],
            video=inp["video"],
            audio=inp["audio"],
        )
        elapsed_ms = (time.perf_counter() - t0) * 1000
        return self._decode_output(raw, inp["media_type"], elapsed_ms)

    @torch.no_grad()
    def analyze_bytes(self, file_bytes: bytes, filename: str) -> Dict:
        """
        Analyse media from raw bytes (e.g. incoming HTTP upload).
        filename is only used to infer the file extension.
        """
        t0    = time.perf_counter()
        feats = self.extractor.extract(filename, file_bytes=file_bytes)
        inp   = self._feats_to_inputs(feats)

        raw = self.model(
            image=inp["image"],
            video=inp["video"],
            audio=inp["audio"],
        )
        elapsed_ms = (time.perf_counter() - t0) * 1000
        return self._decode_output(raw, inp["media_type"], elapsed_ms)


# ──────────────────────────────────────────────────────────────
# EXAMPLE FASTAPI INTEGRATION  (copy into your router file)
# ──────────────────────────────────────────────────────────────
"""
from fastapi import FastAPI, UploadFile, File
from inference.inference_engine import ViralityInferenceEngine

app    = FastAPI()
engine = ViralityInferenceEngine("checkpoints/best_model.pt")

@app.post("/analyze")
async def analyze(file: UploadFile = File(...)):
    content = await file.read()
    result  = engine.analyze_bytes(content, file.filename)
    return result
"""

# ──────────────────────────────────────────────────────────────
# EXAMPLE FLASK INTEGRATION
# ──────────────────────────────────────────────────────────────
"""
from flask import Flask, request, jsonify
from inference.inference_engine import ViralityInferenceEngine

app    = Flask(__name__)
engine = ViralityInferenceEngine("checkpoints/best_model.pt")

@app.route("/analyze", methods=["POST"])
def analyze():
    f      = request.files["file"]
    result = engine.analyze_bytes(f.read(), f.filename)
    return jsonify(result)
"""
