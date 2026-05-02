"""
AI Content Virality Analyzer - Core Model Architecture
=======================================================
Hybrid CNN + Transformer architecture for multi-modal virality prediction.

Supports: Images, Videos, Audio
Outputs : Virality score (0–100), tier, hook sequence, rhythmic pacing,
          visual hierarchy, semantic SEO scores, and protocol text labels.
"""

import torch
import torch.nn as nn
import torch.nn.functional as F
from torch import Tensor
from typing import Optional, Dict, Tuple


# ──────────────────────────────────────────────────────────────
# 1. SHARED BLOCKS
# ──────────────────────────────────────────────────────────────

class SEBlock(nn.Module):
    """Squeeze-and-Excitation channel-attention block."""

    def __init__(self, channels: int, reduction: int = 16):
        super().__init__()
        self.pool = nn.AdaptiveAvgPool2d(1)
        self.fc = nn.Sequential(
            nn.Linear(channels, channels // reduction, bias=False),
            nn.ReLU(inplace=True),
            nn.Linear(channels // reduction, channels, bias=False),
            nn.Sigmoid(),
        )

    def forward(self, x: Tensor) -> Tensor:
        b, c, _, _ = x.shape
        w = self.pool(x).view(b, c)
        w = self.fc(w).view(b, c, 1, 1)
        return x * w


class ConvBlock(nn.Module):
    def __init__(self, in_ch: int, out_ch: int, stride: int = 1):
        super().__init__()
        self.conv = nn.Sequential(
            nn.Conv2d(in_ch, out_ch, 3, stride=stride, padding=1, bias=False),
            nn.BatchNorm2d(out_ch),
            nn.ReLU(inplace=True),
            nn.Conv2d(out_ch, out_ch, 3, padding=1, bias=False),
            nn.BatchNorm2d(out_ch),
        )
        self.skip = nn.Sequential(
            nn.Conv2d(in_ch, out_ch, 1, stride=stride, bias=False),
            nn.BatchNorm2d(out_ch),
        ) if (stride != 1 or in_ch != out_ch) else nn.Identity()
        self.se = SEBlock(out_ch)
        self.relu = nn.ReLU(inplace=True)

    def forward(self, x: Tensor) -> Tensor:
        return self.relu(self.se(self.conv(x)) + self.skip(x))


# ──────────────────────────────────────────────────────────────
# 2. IMAGE ENCODER  (visual-hierarchy + hook-sequence features)
# ──────────────────────────────────────────────────────────────

class ImageEncoder(nn.Module):
    """
    Lightweight ResNet-style backbone with SE blocks.
    Input : (B, 3, H, W)  — RGB frame, normalised to [-1,1]
    Output: (B, 512)       — visual embedding
    """

    def __init__(self, embed_dim: int = 512):
        super().__init__()
        self.stem = nn.Sequential(
            nn.Conv2d(3, 64, 7, stride=2, padding=3, bias=False),
            nn.BatchNorm2d(64),
            nn.ReLU(inplace=True),
            nn.MaxPool2d(3, stride=2, padding=1),
        )
        self.layer1 = nn.Sequential(ConvBlock(64, 64),  ConvBlock(64, 64))
        self.layer2 = nn.Sequential(ConvBlock(64, 128, stride=2), ConvBlock(128, 128))
        self.layer3 = nn.Sequential(ConvBlock(128, 256, stride=2), ConvBlock(256, 256))
        self.layer4 = nn.Sequential(ConvBlock(256, 512, stride=2), ConvBlock(512, 512))
        self.pool   = nn.AdaptiveAvgPool2d(1)
        self.proj   = nn.Linear(512, embed_dim)

    def forward(self, x: Tensor) -> Tensor:
        x = self.stem(x)
        x = self.layer1(x)
        x = self.layer2(x)
        x = self.layer3(x)
        x = self.layer4(x)
        x = self.pool(x).flatten(1)
        return self.proj(x)


# ──────────────────────────────────────────────────────────────
# 3. VIDEO ENCODER  (temporal / rhythmic-pacing features)
# ──────────────────────────────────────────────────────────────

class VideoEncoder(nn.Module):
    """
    3-D CNN + Temporal Transformer for video clips.
    Input : (B, T, 3, H, W)  — T sampled frames
    Output: (B, 512)
    """

    def __init__(self, embed_dim: int = 512, num_frames: int = 16,
                 n_heads: int = 8, tf_layers: int = 2):
        super().__init__()
        self.frame_enc = ImageEncoder(embed_dim=embed_dim)  # shared weights per frame
        encoder_layer  = nn.TransformerEncoderLayer(
            d_model=embed_dim, nhead=n_heads,
            dim_feedforward=embed_dim * 2, dropout=0.1,
            batch_first=True, norm_first=True,
        )
        self.temporal_tf = nn.TransformerEncoder(encoder_layer, num_layers=tf_layers)
        self.pos_emb     = nn.Embedding(num_frames, embed_dim)
        self.cls_token   = nn.Parameter(torch.zeros(1, 1, embed_dim))
        nn.init.trunc_normal_(self.cls_token, std=0.02)

    def forward(self, video: Tensor) -> Tensor:
        B, T, C, H, W = video.shape
        frames = video.view(B * T, C, H, W)
        feats  = self.frame_enc(frames).view(B, T, -1)         # (B, T, D)

        pos  = self.pos_emb(torch.arange(T, device=video.device))
        feats = feats + pos                                      # positional encoding

        cls = self.cls_token.expand(B, -1, -1)
        seq = torch.cat([cls, feats], dim=1)                    # (B, T+1, D)
        out = self.temporal_tf(seq)
        return out[:, 0]                                         # CLS token → (B, D)


# ──────────────────────────────────────────────────────────────
# 4. AUDIO ENCODER  (rhythmic pacing + hook-sequence features)
# ──────────────────────────────────────────────────────────────

class AudioEncoder(nn.Module):
    """
    1-D CNN over mel-spectrogram + BiGRU.
    Input : (B, 1, F, T)  — mel-spectrogram (F freq bins, T time steps)
    Output: (B, 512)
    """

    def __init__(self, embed_dim: int = 512, freq_bins: int = 128):
        super().__init__()
        self.cnn = nn.Sequential(
            nn.Conv2d(1,  32, (3, 3), padding=1), nn.BatchNorm2d(32), nn.ReLU(),
            nn.Conv2d(32, 64, (3, 3), padding=1), nn.BatchNorm2d(64), nn.ReLU(),
            nn.MaxPool2d((2, 1)),
            nn.Conv2d(64, 128, (3, 3), padding=1), nn.BatchNorm2d(128), nn.ReLU(),
            nn.MaxPool2d((2, 1)),
            nn.Conv2d(128, 256, (3, 3), padding=1), nn.BatchNorm2d(256), nn.ReLU(),
            nn.AdaptiveAvgPool2d((1, None)),          # collapse freq axis
        )
        self.gru  = nn.GRU(256, embed_dim // 2, num_layers=2,
                           bidirectional=True, batch_first=True, dropout=0.2)
        self.proj = nn.Linear(embed_dim, embed_dim)

    def forward(self, spec: Tensor) -> Tensor:
        B = spec.size(0)
        x = self.cnn(spec)                    # (B, 256, 1, T')
        x = x.squeeze(2).permute(0, 2, 1)    # (B, T', 256)
        _, h = self.gru(x)                    # h: (4, B, D/2)
        h = torch.cat([h[-2], h[-1]], dim=-1) # (B, D)
        return self.proj(h)


# ──────────────────────────────────────────────────────────────
# 5. FUSION + PREDICTION HEAD
# ──────────────────────────────────────────────────────────────

class ModalityFusion(nn.Module):
    """Cross-modal attention fusion for image / video / audio embeddings."""

    def __init__(self, embed_dim: int = 512, n_heads: int = 8):
        super().__init__()
        self.attn = nn.MultiheadAttention(embed_dim, n_heads,
                                          batch_first=True, dropout=0.1)
        self.norm = nn.LayerNorm(embed_dim)

    def forward(self, tokens: Tensor) -> Tensor:
        """tokens: (B, M, D) where M = number of modalities present."""
        out, _ = self.attn(tokens, tokens, tokens)
        return self.norm(out + tokens).mean(dim=1)  # mean pool → (B, D)


class ViralityHead(nn.Module):
    """
    Shared prediction head.
    Outputs
    -------
    virality_score      : (B, 1)   — 0-100 continuous
    tier_logits         : (B, 5)   — Viral / High / Medium / Low / Flop
    hook_score          : (B, 1)   — 0-1 sub-score
    rhythm_score        : (B, 1)   — 0-1 sub-score
    visual_hier_score   : (B, 1)   — 0-1 sub-score
    seo_score           : (B, 1)   — 0-1 sub-score
    protocol_logits     : (B, 3, P)— popular / emotional / curiosity (P classes each)
    """

    TIER_NAMES      = ["Flop", "Low", "Medium", "High", "Viral"]
    CAPTION_CLASSES = 64   # top-K caption prototype IDs
    PROTOCOL_SLOTS  = 3    # popular, emotional, curiosity

    def __init__(self, embed_dim: int = 512):
        super().__init__()
        self.mlp = nn.Sequential(
            nn.Linear(embed_dim, 256), nn.GELU(), nn.Dropout(0.2),
            nn.Linear(256, 128),       nn.GELU(), nn.Dropout(0.1),
        )
        self.score_head    = nn.Linear(128, 1)
        self.tier_head     = nn.Linear(128, 5)
        self.sub_heads     = nn.Linear(128, 4)   # hook, rhythm, visual, seo
        self.protocol_head = nn.Linear(128, self.PROTOCOL_SLOTS * self.CAPTION_CLASSES)

    def forward(self, fused: Tensor) -> Dict[str, Tensor]:
        h = self.mlp(fused)
        score        = torch.sigmoid(self.score_head(h)) * 100          # [0,100]
        tier_logits  = self.tier_head(h)
        sub          = torch.sigmoid(self.sub_heads(h))
        proto_logits = self.protocol_head(h).view(
            h.size(0), self.PROTOCOL_SLOTS, self.CAPTION_CLASSES
        )
        return {
            "virality_score":     score,
            "tier_logits":        tier_logits,
            "hook_score":         sub[:, 0:1],
            "rhythm_score":       sub[:, 1:2],
            "visual_hier_score":  sub[:, 2:3],
            "seo_score":          sub[:, 3:4],
            "protocol_logits":    proto_logits,  # (B, 3, P)
        }


# ──────────────────────────────────────────────────────────────
# 6. UNIFIED MODEL
# ──────────────────────────────────────────────────────────────

class ViralityAnalyzer(nn.Module):
    """
    Full multi-modal virality prediction model.

    Forward inputs (all optional — pass None for absent modalities):
        image  : (B, 3, H, W)       — single image
        video  : (B, T, 3, H, W)    — video clip
        audio  : (B, 1, F, Tf)      — mel-spectrogram
    """

    def __init__(self, embed_dim: int = 512):
        super().__init__()
        self.image_enc  = ImageEncoder(embed_dim)
        self.video_enc  = VideoEncoder(embed_dim)
        self.audio_enc  = AudioEncoder(embed_dim)
        self.fusion     = ModalityFusion(embed_dim)
        self.head       = ViralityHead(embed_dim)

    def forward(
        self,
        image: Optional[Tensor] = None,
        video: Optional[Tensor] = None,
        audio: Optional[Tensor] = None,
    ) -> Dict[str, Tensor]:
        tokens = []
        if image is not None:
            tokens.append(self.image_enc(image).unsqueeze(1))
        if video is not None:
            tokens.append(self.video_enc(video).unsqueeze(1))
        if audio is not None:
            tokens.append(self.audio_enc(audio).unsqueeze(1))

        if not tokens:
            raise ValueError("At least one modality must be provided.")

        fused = self.fusion(torch.cat(tokens, dim=1))   # (B, D)
        return self.head(fused)
