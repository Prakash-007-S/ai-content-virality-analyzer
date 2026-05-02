"""
FastAPI Inference Server
========================
Run this alongside your Next.js dev server.

Start with:
    uvicorn server:app --host 0.0.0.0 --port 8000 --reload

Endpoints:
    POST /analyze          — upload a media file, returns virality analysis
    GET  /health           — liveness check
    GET  /protocols/{id}   — resolve a protocol/caption ID to its text
"""

import json
import os
import sys
import time
import tempfile
import logging
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Optional

import torch
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

# ── Ensure the virality_analyzer package is importable ────────
ROOT = Path(__file__).parent
sys.path.insert(0, str(ROOT))

from inference.inference_engine import ViralityInferenceEngine

logging.basicConfig(level=logging.INFO)
log = logging.getLogger("virality_server")

# ──────────────────────────────────────────────────────────────
# GLOBAL STATE  (model loaded once, reused across requests)
# ──────────────────────────────────────────────────────────────

engine: Optional[ViralityInferenceEngine] = None
prototypes: dict = {}

CHECKPOINT = str(ROOT / "checkpoints" / "best_model.pt")
PROTO_FILE  = str(ROOT / "configs" / "caption_prototypes.json")

SUPPORTED_EXTENSIONS = {
    ".jpg", ".jpeg", ".png", ".webp", ".bmp",   # images
    ".mp4", ".mov", ".avi", ".mkv", ".webm",     # videos
    ".mp3", ".wav", ".flac", ".ogg", ".aac",     # audio
}


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Load model on startup; release on shutdown."""
    global engine, prototypes

    log.info("Loading ViralityAnalyzer model…")
    t0 = time.perf_counter()
    try:
        engine = ViralityInferenceEngine(
            checkpoint_path=CHECKPOINT,
            embed_dim=512,
            device="cuda" if torch.cuda.is_available() else "cpu",
        )
        log.info(f"Model ready in {time.perf_counter()-t0:.2f}s on {engine.device}")
    except Exception as e:
        log.error(f"Failed to load model: {e}")
        engine = None

    if Path(PROTO_FILE).exists():
        with open(PROTO_FILE, encoding="utf-8") as f:
            prototypes = json.load(f)

    yield

    log.info("Shutting down inference server.")
    engine = None


# ──────────────────────────────────────────────────────────────
# APP
# ──────────────────────────────────────────────────────────────

app = FastAPI(
    title="AI Content Virality Analyzer API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],          # tighten in production
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


# ──────────────────────────────────────────────────────────────
# SCHEMAS
# ──────────────────────────────────────────────────────────────

class ViralityResult(BaseModel):
    virality_score:      float
    virality_tier:       str
    tier_index:          int
    tier_confidence:     float
    hook_score:          float
    rhythm_score:        float
    visual_hier_score:   float
    seo_score:           float
    popular_caption:     str
    viral_protocol:      str
    emotional_protocol:  str
    curiosity_protocol:  str
    media_type:          str
    processing_ms:       float
    # resolved text labels (from prototypes.json)
    caption_text:        Optional[str] = None
    emotional_text:      Optional[str] = None
    curiosity_text:      Optional[str] = None
    is_dummy_weights:    bool = False


# ──────────────────────────────────────────────────────────────
# HELPERS
# ──────────────────────────────────────────────────────────────

def _resolve_proto(proto_dict: dict, id_str: str, field: str) -> Optional[str]:
    """Look up a protocol ID string like 'protocol_id_5' in the JSON config."""
    idx = id_str.split("_")[-1]
    entry = proto_dict.get(field, {}).get(idx)
    if entry is None:
        return None
    if isinstance(entry, dict):
        return entry.get("label") or entry.get("tactic") or str(entry)
    return str(entry)


def _is_dummy() -> bool:
    """Check if we're running with untrained (random) weights."""
    if engine is None:
        return True
    try:
        ckpt = torch.load(CHECKPOINT, map_location="cpu", weights_only=True)
        metrics = ckpt.get("metrics", {})
        return "note" in metrics and "DUMMY" in metrics.get("note", "")
    except Exception:
        return False


# ──────────────────────────────────────────────────────────────
# ENDPOINTS
# ──────────────────────────────────────────────────────────────

@app.get("/health")
async def health():
    return {
        "status":       "ok" if engine is not None else "model_not_loaded",
        "device":       engine.device if engine else None,
        "dummy_weights": _is_dummy(),
        "timestamp":    time.time(),
    }


@app.post("/analyze", response_model=ViralityResult)
async def analyze(file: UploadFile = File(...)):
    if engine is None:
        raise HTTPException(503, "Model not loaded. Check server logs.")

    # Validate extension
    ext = Path(file.filename or "").suffix.lower()
    if ext not in SUPPORTED_EXTENSIONS:
        raise HTTPException(
            400,
            f"Unsupported file type '{ext}'. "
            f"Supported: {', '.join(sorted(SUPPORTED_EXTENSIONS))}"
        )

    # Max file size: 200 MB
    content = await file.read()
    if len(content) > 200 * 1024 * 1024:
        raise HTTPException(413, "File too large (max 200 MB).")

    try:
        raw = engine.analyze_bytes(content, file.filename)
    except Exception as e:
        log.exception("Inference error")
        raise HTTPException(500, f"Inference failed: {e}")

    # Resolve protocol IDs to human-readable text
    cap_id  = raw["popular_caption"].split("_")[-1]
    emo_id  = raw["emotional_protocol"].split("_")[-1]
    cur_id  = raw["curiosity_protocol"].split("_")[-1]

    caption_text   = prototypes.get("caption_prototypes", {}).get(cap_id)
    emotional_text = _resolve_proto(prototypes, raw["emotional_protocol"], "emotional_protocol")
    curiosity_text = _resolve_proto(prototypes, raw["curiosity_protocol"], "curiosity_protocol")

    return ViralityResult(
        **raw,
        caption_text    = caption_text,
        emotional_text  = emotional_text,
        curiosity_text  = curiosity_text,
        is_dummy_weights = _is_dummy(),
    )


@app.get("/protocols/{slot}/{proto_id}")
async def get_protocol(slot: str, proto_id: int):
    """
    Resolve a protocol ID to its full definition.
    slot: 'caption' | 'emotional' | 'curiosity'
    """
    slot_map = {
        "caption":   "caption_prototypes",
        "emotional": "emotional_protocol",
        "curiosity": "curiosity_protocol",
    }
    key = slot_map.get(slot)
    if key is None:
        raise HTTPException(400, f"Unknown slot '{slot}'")

    entry = prototypes.get(key, {}).get(str(proto_id))
    if entry is None:
        raise HTTPException(404, f"Protocol {slot}/{proto_id} not found")

    return {"slot": slot, "id": proto_id, "definition": entry}
