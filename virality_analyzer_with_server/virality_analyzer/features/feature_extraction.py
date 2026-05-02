"""
Feature Engineering Pipeline
=============================
Extracts ML-ready tensors from raw image / video / audio files.

Virality-relevant features extracted
-------------------------------------
Image  : colour histogram, saliency proxy (gradient magnitude),
         rule-of-thirds grid compliance, sharpness, contrast,
         face-region heatmap (via Haar — no DNN dependency).
Video  : frame-difference motion energy, scene-cut density (hook proxy),
         optical-flow magnitude (rhythm proxy), per-frame image features.
Audio  : mel-spectrogram, tempo (BPM), RMS energy envelope,
         beat strength, spectral centroid, zero-crossing rate.
"""

import io
import warnings
from pathlib import Path
from typing import Dict, Optional, Tuple, Union

import cv2
import librosa
import numpy as np
import torch
from PIL import Image
from torchvision import transforms

warnings.filterwarnings("ignore", category=UserWarning)

# ──────────────────────────────────────────────────────────────
# CONSTANTS
# ──────────────────────────────────────────────────────────────
IMAGE_SIZE   = (224, 224)
NUM_FRAMES   = 16          # frames sampled per video clip
MEL_BINS     = 128         # frequency bins for mel-spectrogram
AUDIO_SR     = 22050       # target sample rate
AUDIO_DUR    = 10.0        # seconds of audio to use
HOP_LENGTH   = 512

_IMG_MEAN = [0.485, 0.456, 0.406]
_IMG_STD  = [0.229, 0.224, 0.225]

_img_transform = transforms.Compose([
    transforms.Resize(IMAGE_SIZE),
    transforms.ToTensor(),
    transforms.Normalize(_IMG_MEAN, _IMG_STD),
])


# ──────────────────────────────────────────────────────────────
# IMAGE FEATURES
# ──────────────────────────────────────────────────────────────

def extract_image_features(
    source: Union[str, Path, bytes, np.ndarray, Image.Image],
) -> Dict[str, Union[torch.Tensor, float]]:
    """
    Returns
    -------
    tensor      : (3, 224, 224)  normalised tensor for model input
    sharpness   : float — Laplacian variance (higher = sharper)
    contrast    : float — RMS contrast
    brightness  : float — mean luminance [0,1]
    rule3_score : float — how well strong edges sit on rule-of-thirds lines
    colour_hist : (96,) tensor — concatenated R/G/B 32-bin histograms
    saliency    : float — mean gradient magnitude (proxy for visual pop)
    """
    # ── load ──
    if isinstance(source, (str, Path)):
        pil = Image.open(source).convert("RGB")
    elif isinstance(source, bytes):
        pil = Image.open(io.BytesIO(source)).convert("RGB")
    elif isinstance(source, np.ndarray):
        pil = Image.fromarray(cv2.cvtColor(source, cv2.COLOR_BGR2RGB))
    elif isinstance(source, Image.Image):
        pil = source.convert("RGB")
    else:
        raise TypeError(f"Unsupported image source type: {type(source)}")

    tensor = _img_transform(pil)

    # ── handcrafted features on OpenCV array ──
    img_cv = np.array(pil)                          # (H,W,3) uint8 RGB
    gray   = cv2.cvtColor(img_cv, cv2.COLOR_RGB2GRAY)
    H, W   = gray.shape

    # Sharpness
    lap       = cv2.Laplacian(gray, cv2.CV_64F)
    sharpness = float(lap.var())

    # Contrast (RMS)
    contrast  = float(gray.std())

    # Brightness
    brightness = float(gray.mean() / 255.0)

    # Rule-of-thirds compliance
    edges  = cv2.Canny(gray, 100, 200)
    grid   = np.zeros_like(edges)
    for frac in [1/3, 2/3]:
        r, c = int(H * frac), int(W * frac)
        grid[max(0, r-5):r+5, :] = 255
        grid[:, max(0, c-5):c+5] = 255
    rule3_score = float((edges & grid).sum() / (edges.sum() + 1e-6))

    # Colour histogram
    hists = []
    for ch in range(3):
        h, _ = np.histogram(img_cv[:, :, ch], bins=32, range=(0, 256))
        hists.append(h / (H * W + 1e-6))
    colour_hist = torch.tensor(np.concatenate(hists), dtype=torch.float32)

    # Saliency proxy (gradient magnitude)
    gx = cv2.Sobel(gray, cv2.CV_64F, 1, 0, ksize=3)
    gy = cv2.Sobel(gray, cv2.CV_64F, 0, 1, ksize=3)
    saliency = float(np.sqrt(gx**2 + gy**2).mean())

    return {
        "tensor":      tensor,
        "sharpness":   sharpness,
        "contrast":    contrast,
        "brightness":  brightness,
        "rule3_score": rule3_score,
        "colour_hist": colour_hist,
        "saliency":    saliency,
    }


# ──────────────────────────────────────────────────────────────
# VIDEO FEATURES
# ──────────────────────────────────────────────────────────────

def extract_video_features(
    video_path: Union[str, Path],
    num_frames: int = NUM_FRAMES,
) -> Dict[str, Union[torch.Tensor, float]]:
    """
    Returns
    -------
    tensor         : (T, 3, 224, 224) sampled frame tensors
    motion_energy  : float — mean frame-diff magnitude (≈ activity level)
    scene_cuts     : int   — number of hard cuts (hook-sequence density)
    flow_magnitude : float — mean optical-flow magnitude (rhythm proxy)
    duration       : float — seconds
    """
    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise IOError(f"Cannot open video: {video_path}")

    total  = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    fps    = cap.get(cv2.CAP_PROP_FPS) or 30.0
    duration = total / fps

    # ── uniform frame sampling ──
    indices = np.linspace(0, total - 1, num_frames, dtype=int)
    raw_frames = []
    for idx in indices:
        cap.set(cv2.CAP_PROP_POS_FRAMES, idx)
        ret, frame = cap.read()
        if ret:
            raw_frames.append(frame)
    cap.release()

    if not raw_frames:
        raise ValueError("No frames could be read from video.")

    # Fill missing frames
    while len(raw_frames) < num_frames:
        raw_frames.append(raw_frames[-1])

    # ── build tensor ──
    tensors = []
    for bgr in raw_frames:
        pil = Image.fromarray(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB))
        tensors.append(_img_transform(pil))
    video_tensor = torch.stack(tensors)   # (T, 3, 224, 224)

    # ── motion energy (frame-diff) ──
    grays = [cv2.cvtColor(f, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255.0
             for f in raw_frames]
    diffs = [np.abs(grays[i+1] - grays[i]).mean() for i in range(len(grays)-1)]
    motion_energy = float(np.mean(diffs)) if diffs else 0.0

    # ── scene-cut detection (hard cuts via diff threshold) ──
    scene_cuts = int(sum(d > 0.15 for d in diffs))

    # ── optical flow magnitude (sparse, fast) ──
    flow_mags = []
    for i in range(min(4, len(raw_frames) - 1)):
        g1 = cv2.cvtColor(raw_frames[i],   cv2.COLOR_BGR2GRAY)
        g2 = cv2.cvtColor(raw_frames[i+1], cv2.COLOR_BGR2GRAY)
        flow = cv2.calcOpticalFlowFarneback(
            g1, g2, None, 0.5, 3, 15, 3, 5, 1.2, 0)
        mag, _ = cv2.cartToPolar(flow[..., 0], flow[..., 1])
        flow_mags.append(float(mag.mean()))
    flow_magnitude = float(np.mean(flow_mags)) if flow_mags else 0.0

    return {
        "tensor":        video_tensor,
        "motion_energy": motion_energy,
        "scene_cuts":    scene_cuts,
        "flow_magnitude": flow_magnitude,
        "duration":      duration,
    }


# ──────────────────────────────────────────────────────────────
# AUDIO FEATURES
# ──────────────────────────────────────────────────────────────

def extract_audio_features(
    source: Union[str, Path, np.ndarray],
    sr: int = AUDIO_SR,
) -> Dict[str, Union[torch.Tensor, float]]:
    """
    Returns
    -------
    tensor         : (1, MEL_BINS, T) mel-spectrogram tensor
    tempo_bpm      : float — estimated BPM
    rms_energy     : float — mean RMS energy
    beat_strength  : float — mean beat-frame strength
    spec_centroid  : float — mean spectral centroid (brightness)
    zcr            : float — mean zero-crossing rate (roughness/noisiness)
    """
    if isinstance(source, np.ndarray):
        y = librosa.resample(source.astype(np.float32), orig_sr=sr, target_sr=AUDIO_SR)
    elif isinstance(source, (io.BytesIO, bytes)):
        # librosa cannot load from BytesIO reliably — write to a temp file
        import tempfile
        raw = source.read() if isinstance(source, io.BytesIO) else source
        suffix = ".wav"
        with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
            tmp.write(raw)
            tmp_path = tmp.name
        try:
            y, sr = librosa.load(tmp_path, sr=AUDIO_SR, duration=AUDIO_DUR, mono=True)
        finally:
            Path(tmp_path).unlink(missing_ok=True)
    else:
        y, sr = librosa.load(str(source), sr=AUDIO_SR,
                             duration=AUDIO_DUR, mono=True)

    # Pad / trim to fixed length
    target_len = int(AUDIO_DUR * AUDIO_SR)
    if len(y) < target_len:
        y = np.pad(y, (0, target_len - len(y)))
    else:
        y = y[:target_len]

    # Mel-spectrogram
    mel = librosa.feature.melspectrogram(
        y=y, sr=AUDIO_SR, n_mels=MEL_BINS,
        hop_length=HOP_LENGTH, n_fft=2048,
    )
    mel_db  = librosa.power_to_db(mel, ref=np.max)
    mel_norm = (mel_db - mel_db.mean()) / (mel_db.std() + 1e-6)
    mel_tensor = torch.tensor(mel_norm, dtype=torch.float32).unsqueeze(0)  # (1,F,T)

    # Tempo & beats
    tempo, beat_frames = librosa.beat.beat_track(y=y, sr=AUDIO_SR,
                                                  hop_length=HOP_LENGTH)
    tempo_bpm    = float(tempo) if np.isscalar(tempo) else float(tempo[0])
    beat_strength = float(librosa.onset.onset_strength(
        y=y, sr=AUDIO_SR, hop_length=HOP_LENGTH).mean())

    # RMS energy
    rms        = librosa.feature.rms(y=y, hop_length=HOP_LENGTH)
    rms_energy = float(rms.mean())

    # Spectral centroid
    sc          = librosa.feature.spectral_centroid(y=y, sr=AUDIO_SR,
                                                     hop_length=HOP_LENGTH)
    spec_centroid = float(sc.mean() / AUDIO_SR)   # normalised

    # Zero-crossing rate
    zcr_arr = librosa.feature.zero_crossing_rate(y, hop_length=HOP_LENGTH)
    zcr     = float(zcr_arr.mean())

    return {
        "tensor":        mel_tensor,
        "tempo_bpm":     tempo_bpm,
        "rms_energy":    rms_energy,
        "beat_strength": beat_strength,
        "spec_centroid": spec_centroid,
        "zcr":           zcr,
    }


# ──────────────────────────────────────────────────────────────
# UNIFIED EXTRACTOR
# ──────────────────────────────────────────────────────────────

class MediaFeatureExtractor:
    """Single entry-point for extracting features from any media file."""

    SUPPORTED_IMAGE = {".jpg", ".jpeg", ".png", ".webp", ".bmp", ".tiff"}
    SUPPORTED_VIDEO = {".mp4", ".mov", ".avi", ".mkv", ".webm", ".m4v"}
    SUPPORTED_AUDIO = {".mp3", ".wav", ".flac", ".ogg", ".aac", ".m4a"}

    def extract(
        self,
        file_path: Union[str, Path],
        file_bytes: Optional[bytes] = None,
    ) -> Dict:
        """
        Auto-detect media type and return feature dict.
        file_bytes is used if provided (for in-memory uploads).
        """
        path = Path(file_path)
        ext  = path.suffix.lower()

        if ext in self.SUPPORTED_IMAGE:
            src = file_bytes if file_bytes is not None else path
            return {"type": "image", **extract_image_features(src)}

        if ext in self.SUPPORTED_VIDEO:
            # Video requires a file path (OpenCV limitation)
            if file_bytes is not None:
                import tempfile
                tmp = Path(tempfile.gettempdir()) / path.name
                tmp.write_bytes(file_bytes)
                feats = extract_video_features(tmp)
                tmp.unlink(missing_ok=True)
            else:
                feats = extract_video_features(path)
            return {"type": "video", **feats}

        if ext in self.SUPPORTED_AUDIO:
            src = str(path) if file_bytes is None else file_bytes
            return {"type": "audio", **extract_audio_features(src)}

        raise ValueError(f"Unsupported file extension: {ext}")
