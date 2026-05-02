interface VideoMetrics {
  motionIntensity: number; // 0 to 1
  hasFace: boolean;
  hasTextOverlay: boolean;
  avgBrightness: number; // 0 to 1
  hasLongSilence: boolean;
  transcript: string;
}

interface ImageMetrics {
  brightness: number;
  contrast: number;
  hasFace: boolean;
  hasText: boolean;
}

interface CaptionMetrics {
  length: number;
  hasEmotion: boolean;
  hasCuriosity: boolean;
  hasCTA: boolean;
}

/**
 * Normalizes a score to strictly be between 0 and 100
 */
const normalize = (score: number) => Math.max(0, Math.min(100, Math.round(score)));

export function calculateVideoScores(metrics: VideoMetrics) {
  // HOOK SCORE: The first 3 seconds
  let hookScore = 65; // Base score
  if (metrics.motionIntensity > 0.05) hookScore += 20; // Fast movement
  if (metrics.hasFace) hookScore += 15;
  if (metrics.hasTextOverlay) hookScore += 10;
  if (metrics.hasLongSilence) hookScore -= 20;
  if (metrics.avgBrightness < 0.3) hookScore -= 10;

  // PACING SCORE
  let pacingScore = 70; // Base score
  pacingScore += (metrics.motionIntensity * 100); // More motion variance = better pacing
  if (metrics.hasLongSilence) pacingScore -= 30; // Dead air destroys pacing
  
  // THUMBNAIL SCORE (using average video metrics if no specific thumbnail uploaded)
  let thumbnailScore = 50;
  if (metrics.avgBrightness > 0.4) thumbnailScore += 20;
  if (metrics.hasFace) thumbnailScore += 20;
  if (metrics.hasTextOverlay) thumbnailScore += 20;

  return {
    hook: normalize(hookScore),
    pacing: normalize(pacingScore),
    thumbnail: normalize(thumbnailScore)
  };
}

export function calculateImageScores(metrics: ImageMetrics) {
  // For images, hook and pacing are less relevant, but we map them logically
  let hookScore = 50;
  if (metrics.brightness > 0.4) hookScore += 15;
  if (metrics.contrast > 0.3) hookScore += 15;
  if (metrics.hasFace) hookScore += 20;
  if (metrics.hasText) hookScore += 10;

  // Pacing (Visual Flow)
  let pacingScore = 50;
  if (metrics.contrast > 0.4) pacingScore += 30;

  // Thumbnail (Main Image Score)
  let thumbnailScore = 50;
  if (metrics.brightness > 0.4) thumbnailScore += 15;
  if (metrics.contrast > 0.3) thumbnailScore += 15;
  if (metrics.hasFace) thumbnailScore += 10;
  if (metrics.hasText) thumbnailScore += 20;

  return {
    hook: normalize(hookScore),
    pacing: normalize(pacingScore),
    thumbnail: normalize(thumbnailScore)
  };
}

interface AudioMetrics {
  wordCount: number;
  hasLongSilence: boolean;
  estimatedPacingScore: number;
  transcript: string;
}

export function calculateAudioScores(metrics: AudioMetrics) {
  let hookScore = 50; // Base score
  if (metrics.wordCount > 5) hookScore += 20; // Words in the first segment grab attention
  if (metrics.hasLongSilence) hookScore -= 20; // Dead air instantly kills the hook

  let pacingScore = 50; // Base score
  pacingScore += metrics.estimatedPacingScore * 0.4; // Boost pacing if WPM is high
  if (metrics.hasLongSilence) pacingScore -= 30;

  // Audio files have no visual component. We explicitly assign a 50 (neutral average) 
  // so the UI stays consistent without unfairly punishing the overall score.
  let thumbnailScore = 50; 

  return {
    hook: normalize(hookScore),
    pacing: normalize(pacingScore),
    thumbnail: normalize(thumbnailScore)
  };
}

export function calculateCaptionScore(metrics: CaptionMetrics) {
  let captionScore = 50; // Base score

  // Length optimization: 100-300 characters is a good sweet spot for TikTok/Reels
  if (metrics.length > 50 && metrics.length < 300) {
    captionScore += 15;
  } else if (metrics.length === 0) {
    captionScore -= 30;
  }

  if (metrics.hasEmotion) captionScore += 10;
  if (metrics.hasCuriosity) captionScore += 15;
  if (metrics.hasCTA) captionScore += 15;

  return normalize(captionScore);
}
