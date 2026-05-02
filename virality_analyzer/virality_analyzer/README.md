# AI Content Virality Analyzer — ML System

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                    ViralityAnalyzer (PyTorch)                   │
│                                                                 │
│  ┌─────────────┐   ┌─────────────┐   ┌─────────────┐          │
│  │ImageEncoder │   │VideoEncoder │   │AudioEncoder │          │
│  │  ResNet +   │   │FrameEnc +   │   │  2D CNN +   │          │
│  │  SE Blocks  │   │Transformer  │   │   BiGRU     │          │
│  └──────┬──────┘   └──────┬──────┘   └──────┬──────┘          │
│         │                 │                  │                  │
│         └─────────────────┴──────────────────┘                 │
│                           │                                     │
│                  ┌────────▼────────┐                           │
│                  │ ModalityFusion  │  (Cross-modal attention)  │
│                  └────────┬────────┘                           │
│                           │                                     │
│                  ┌────────▼────────┐                           │
│                  │  ViralityHead   │                           │
│                  │  (MLP + heads)  │                           │
│                  └────────┬────────┘                           │
│                           │                                     │
│   virality_score │ tier_logits │ sub_scores │ protocol_logits  │
└─────────────────────────────────────────────────────────────────┘
```

## Model Components

### Encoders
| Modality | Architecture | Input Shape | Output |
|----------|-------------|-------------|--------|
| Image | ResNet-style CNN + SE blocks | (B,3,224,224) | (B,512) |
| Video | ImageEncoder (per frame) + Temporal Transformer | (B,T,3,224,224) | (B,512) |
| Audio | 2D CNN + Bidirectional GRU over mel-spectrogram | (B,1,128,T) | (B,512) |

### Fusion
Cross-modal multi-head attention (8 heads) pools all present modality embeddings into a single (B, 512) vector.

### Prediction Heads
- **Virality score**: Linear → Sigmoid × 100
- **Tier classification**: Linear → 5-class softmax
- **Sub-scores** (hook, rhythm, visual, SEO): Linear → 4× Sigmoid
- **Protocol logits**: Linear → (3, 64) for popular / emotional / curiosity caption IDs

## Feature Engineering

### Image
- Pixel tensor (normalised ImageNet stats)
- Sharpness (Laplacian variance)
- Contrast (RMS of grayscale)
- Brightness (mean luminance)
- Rule-of-thirds compliance score
- Colour histogram (96-dim, 3 channels × 32 bins)
- Saliency proxy (Sobel gradient magnitude)

### Video
- Sampled frame tensors (16 frames, uniform)
- Motion energy (inter-frame pixel difference)
- Scene-cut count (hard cut detection → hook-sequence proxy)
- Optical flow magnitude (Farneback → rhythm proxy)
- Duration

### Audio
- Mel-spectrogram (128 bins, 10s, 22050Hz → tensor)
- Tempo (BPM via librosa beat tracker)
- RMS energy envelope mean
- Beat strength
- Spectral centroid (normalised)
- Zero-crossing rate

## Multi-Task Loss

```
L_total = 1.0·L_score + 0.5·L_tier + 0.4·L_sub + 0.3·L_protocol

L_score    → MSELoss on normalised virality score
L_tier     → CrossEntropyLoss (label_smoothing=0.05)
L_sub      → BCELoss on 4 sub-scores
L_protocol → CrossEntropyLoss averaged over 3 protocol slots
```

## Evaluation Metrics
- Score: MAE, R²
- Tier: Top-1 Accuracy
- Sub-scores: MAE per dimension
- Protocols: Top-3 Accuracy

## Dataset Format

### metadata.csv
```
file_path,virality_score,tier,hook_score,rhythm_score,visual_score,seo_score,caption_id,emotional_id,curiosity_id
images/post_001.jpg,73.2,3,0.81,0.62,0.77,0.55,14,3,8
videos/clip_002.mp4,91.4,4,0.95,0.88,0.90,0.71,4,0,1
audio/track_003.mp3,44.1,2,0.50,0.73,0.0,0.41,29,5,9
```

### Directory layout
```
data/
├── metadata.csv
├── images/    *.jpg *.png *.webp
├── videos/    *.mp4 *.mov *.avi
└── audio/     *.mp3 *.wav *.flac
```

**Tier labels**: 0=Flop, 1=Low, 2=Medium, 3=High, 4=Viral
**caption_id / emotional_id / curiosity_id**: 0–63 integer prototype indices

## Installation

```bash
pip install -r requirements.txt
```

GPU strongly recommended for video training. CPU inference is supported.

## Training

```bash
python -m training.train
```

Or programmatically:
```python
from training.train import run_training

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
    "device":         "cuda",
})
```

### Bootstrapping without labelled data
1. Collect media files from social platforms with engagement counts
2. Normalise engagement counts to [0,100] as `virality_score`
3. Derive tier from score quintiles
4. Run `training.dataset.generate_synthetic_metadata()` for development

## Inference Integration

### FastAPI
```python
from fastapi import FastAPI, UploadFile, File
from inference.inference_engine import ViralityInferenceEngine

app    = FastAPI()
engine = ViralityInferenceEngine("checkpoints/best_model.pt")

@app.post("/analyze")
async def analyze(file: UploadFile = File(...)):
    content = await file.read()
    return engine.analyze_bytes(content, file.filename)
```

### Flask
```python
from flask import Flask, request, jsonify
from inference.inference_engine import ViralityInferenceEngine

app    = Flask(__name__)
engine = ViralityInferenceEngine("checkpoints/best_model.pt")

@app.route("/analyze", methods=["POST"])
def analyze():
    f = request.files["file"]
    return jsonify(engine.analyze_bytes(f.read(), f.filename))
```

### Sample JSON response
```json
{
  "virality_score":      82.4,
  "virality_tier":       "High",
  "tier_index":          3,
  "tier_confidence":     0.91,
  "hook_score":          0.78,
  "rhythm_score":        0.65,
  "visual_hier_score":   0.82,
  "seo_score":           0.71,
  "popular_caption":     "caption_id_42",
  "viral_protocol":      "protocol_id_42",
  "emotional_protocol":  "protocol_id_29",
  "curiosity_protocol":  "protocol_id_5",
  "media_type":          "video",
  "processing_ms":       143.2
}
```

## Protocol Lookup
Map `caption_id`, `emotional_id`, `curiosity_id` integers to their text
descriptions via `configs/caption_prototypes.json`.

## Model Size
~12M parameters at embed_dim=512. Reduce to embed_dim=256 for lighter
deployment (~4M params) at some accuracy cost.
