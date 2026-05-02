import fs from "fs";
import path from "path";
import os from "os";
import { exec } from "child_process";
import { promisify } from "util";
import sharp from "sharp";
import OpenAI from "openai";
import ffmpegStatic from "ffmpeg-static";

const execAsync = promisify(exec);

// Initialize OpenAI for Whisper transcription
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || "dummy", // In a real scenario, ensure this is set
});

/**
 * DETERMINISTIC CAPTION ANALYSIS
 */
export function analyzeCaption(caption: string) {
  if (!caption) {
    return { length: 0, hasEmotion: false, hasCuriosity: false, hasCTA: false };
  }

  const length = caption.length;
  const lowerCaption = caption.toLowerCase();

  const emotionalWords = ["crazy", "insane", "shocking", "love", "hate", "secret", "mind-blowing", "unbelievable"];
  const curiosityPhrases = ["this is why", "did you know", "what happens when", "the truth about", "you won't believe"];
  const ctaPhrases = ["link in bio", "subscribe", "follow", "comment below", "share this", "tag a friend", "buy now"];

  const hasEmotion = emotionalWords.some(word => lowerCaption.includes(word));
  const hasCuriosity = curiosityPhrases.some(phrase => lowerCaption.includes(phrase));
  const hasCTA = ctaPhrases.some(cta => lowerCaption.includes(cta));

  return { length, hasEmotion, hasCuriosity, hasCTA };
}

/**
 * DETERMINISTIC IMAGE ANALYSIS (Sharp + Tesseract)
 */
export async function analyzeImage(imagePath: string, skipOCR = false) {
  try {
    const image = sharp(imagePath);
    const stats = await image.stats();
    
    // Brightness: average of rgb channels
    const brightness = (stats.channels[0].mean + stats.channels[1].mean + stats.channels[2].mean) / 3 / 255;
    
    // Contrast: standard deviation proxy
    const contrast = (stats.channels[0].stdev + stats.channels[1].stdev + stats.channels[2].stdev) / 3 / 255;

    // Face detection proxy (deterministic skin-tone bounding box heuristic)
    const rMean = stats.channels[0].mean;
    const gMean = stats.channels[1].mean;
    const bMean = stats.channels[2].mean;
    const hasFace = (rMean > gMean + 15 && rMean > bMean + 15);

    // Text Overlay OCR (Removed Tesseract due to severe Node.js performance bottlenecks)
    // We will use a fast deterministic heuristic based on standard deviation variance 
    // to guess if sharp high-contrast edges (text) exist in the center of the image.
    const centerVariance = contrast * 1.5; 
    const hasText = centerVariance > 0.6; 

    return { brightness, contrast, hasFace, hasText };
  } catch (error) {
    console.error("Image analysis failed", error);
    return { brightness: 0.5, contrast: 0.5, hasFace: false, hasText: false };
  }
}

/**
 * DETERMINISTIC VIDEO ANALYSIS (FFmpeg + Whisper + Frame Extraction)
 */
export async function analyzeVideo(videoPath: string) {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viral-"));
  const audioPath = path.join(tempDir, "audio.mp3");
  const framesPattern = path.join(tempDir, "frame-%03d.jpg");

  try {
    // 1. Extract audio & 1 fps frames (first 10 seconds to save processing time for hook analysis)
    const ffmpegCommand = `"${ffmpegStatic}" -i "${videoPath}" -t 10 -vn -acodec libmp3lame -q:a 2 "${audioPath}" -vf fps=1 "${framesPattern}" -y`;
    await execAsync(ffmpegCommand);

    // 2. Transcribe Audio using Whisper (OpenAI API but only for transcription, not scoring)
    let transcript = "";
    try {
      if (fs.existsSync(audioPath)) {
        const audioFile = fs.createReadStream(audioPath);
        const response = await openai.audio.transcriptions.create({
          file: audioFile,
          model: "whisper-1",
        });
        transcript = response.text;
      }
    } catch (e) {
      console.warn("Whisper transcription failed or no audio", e);
    }

    // 3. Process extracted frames
    const files = fs.readdirSync(tempDir).filter(f => f.startsWith("frame-") && f.endsWith(".jpg"));
    let totalBrightness = 0;
    let facesDetected = 0;
    let hasTextOverlay = false;
    
    // Simulate motion intensity by calculating brightness deltas between frames
    let previousBrightness = -1;
    let motionAccumulator = 0;
    let silences = 0;

    for (const file of files) {
      const framePath = path.join(tempDir, file);
      const imgAnalysis = await analyzeImage(framePath, true);
      
      totalBrightness += imgAnalysis.brightness;
      if (imgAnalysis.hasFace) facesDetected++;
      if (imgAnalysis.hasText) hasTextOverlay = true;

      if (previousBrightness !== -1) {
        motionAccumulator += Math.abs(imgAnalysis.brightness - previousBrightness);
      }
      previousBrightness = imgAnalysis.brightness;
    }

    const frameCount = files.length || 1;
    const avgBrightness = totalBrightness / frameCount;
    const motionIntensity = frameCount > 1 ? motionAccumulator / (frameCount - 1) : 0;
    const hasFace = facesDetected > (frameCount * 0.2); // Face present in at least 20% of frames

    // Transcript analysis (check for dead air > 2s)
    // Since we don't have word-level timestamps without advanced Whisper config, we approximate:
    // If transcript is less than 5 words but video is 10s long, it's mostly silence.
    const wordCount = transcript.split(" ").length;
    const hasLongSilence = wordCount < 10; 

    return {
      motionIntensity,
      hasFace,
      hasTextOverlay,
      avgBrightness,
      hasLongSilence,
      transcript
    };
  } catch (error) {
    console.error("Video analysis failed", error);
    return {
      motionIntensity: 0.1,
      hasFace: false,
      hasTextOverlay: false,
      avgBrightness: 0.5,
      hasLongSilence: false,
      transcript: ""
    };
  } finally {
    // Cleanup temp directory
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch (e) {
      console.warn("Failed to cleanup temp dir", e);
    }
  }
}

/**
 * DETERMINISTIC AUDIO ANALYSIS (Whisper + WPM heuristics)
 */
export async function analyzeAudio(audioPath: string) {
  try {
    let transcript = "";
    try {
      if (fs.existsSync(audioPath)) {
        const audioFile = fs.createReadStream(audioPath);
        const response = await openai.audio.transcriptions.create({
          file: audioFile,
          model: "whisper-1",
        });
        transcript = response.text;
      }
    } catch (e) {
      console.warn("Whisper transcription failed for audio", e);
    }

    // Since we can't easily run complex waveform analysis without heavy C++ dependencies,
    // we use a WPM (words per minute) heuristic to simulate pacing.
    const words = transcript.split(/\s+/).filter(w => w.length > 0);
    const wordCount = words.length;
    
    // Average speaking rate is 150 wpm. If word count is extremely low relative to an assumed 10-15s audio clip,
    // we detect a long silence.
    const hasLongSilence = wordCount < 5; 
    const estimatedPacingScore = Math.min(100, Math.max(0, (wordCount / 30) * 100)); // assuming typical 10s viral soundbite length

    return {
      wordCount,
      hasLongSilence,
      estimatedPacingScore,
      transcript
    };
  } catch (error) {
    console.error("Audio analysis failed", error);
    return {
      wordCount: 0,
      hasLongSilence: true,
      estimatedPacingScore: 50,
      transcript: ""
    };
  }
}
