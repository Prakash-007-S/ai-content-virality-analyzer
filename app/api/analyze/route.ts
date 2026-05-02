import { NextResponse } from "next/server";
import OpenAI from "openai";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY || "dummy" });

function generateDeterministicFeedback(scores: any, caption: string) {
  let viralText = `Stop scrolling! 🛑 ${caption || 'Drop a 🔥 if you agree!'}`;
  let emotionalText = `I can't believe I'm sharing this... ${caption || 'Let me know if you relate. 👇'}`;
  let curiosityText = `The secret nobody tells you about... 🤫 ${caption || '(Watch till the end!)'}`;

  return {
    breakdown: {
      hook: {
        whatsWrong: scores.hook > 80 ? "Initial engagement metrics are mathematically solid." : "Lacks immediate high-contrast visual grab or strong auditory punch.",
        whyItMatters: "Viewers decide to stay or swipe in the first 3 seconds.",
        howToFix: "Start with aggressive motion, high contrast, or a pattern-interrupting sound."
      },
      pacing: {
        whatsWrong: scores.pacing > 80 ? "Pacing is statistically optimal." : "Slow cut rate or dead air detected.",
        whyItMatters: "Boredom is the #1 algorithmic killer for retention.",
        howToFix: "Trim out all silence gaps and increase visual cuts."
      },
      thumbnail: {
        whatsWrong: scores.thumbnail > 80 ? "Strong visual composition." : "Visuals lack bright, high-contrast focal points.",
        whyItMatters: "High contrast and readability drive initial click-through rate.",
        howToFix: "Brighten the subject and add massive, bold text overlays."
      },
      caption: {
        whatsWrong: scores.caption > 80 ? "Caption is highly optimized for SEO." : "Missing explicit emotional triggers and CTAs.",
        whyItMatters: "The algorithm uses text semantics to categorize your content to the FYP.",
        howToFix: "Add curiosity gaps ('This is why...') and a clear Call to Action."
      }
    },
    captionVariants: {
      viral: viralText,
      emotional: emotionalText,
      curiosity: curiosityText
    }
  };
}

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const caption = formData.get("caption") as string || "";
    const file = formData.get("file") as File;

    if (!file || file.size === 0) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    // 1. Call Python ML Backend
    const pyFormData = new FormData();
    pyFormData.append("file", file);

    const pyRes = await fetch("http://127.0.0.1:8000/analyze", {
      method: "POST",
      body: pyFormData
    });

    if (!pyRes.ok) {
      const errText = await pyRes.text();
      console.error("Python API Error:", errText);
      throw new Error(`Python API responded with status ${pyRes.status}`);
    }

    const pyResult = await pyRes.json();

    // Map Python Result (scores are 0-1 except virality_score which is 0-100)
    const scores = {
      hook: Math.round(pyResult.hook_score * 100),
      pacing: Math.round(pyResult.rhythm_score * 100),
      thumbnail: Math.round(pyResult.visual_hier_score * 100),
      caption: Math.round(pyResult.seo_score * 100)
    };
    const overallScore = Math.round(pyResult.virality_score);

    // 2. OpenAI Explanation Generation
    const prompt = `
You are a top-tier viral growth expert. I ran an AI deep-learning model on a user's media.
Here are the raw scores (0-100):
Hook: ${scores.hook}, Pacing: ${scores.pacing}, Visual/Thumbnail: ${scores.thumbnail}, Caption: ${scores.caption}

Original Caption: "${caption}"
Predicted Virality Tier: "${pyResult.virality_tier}"

Provide a JSON response strictly matching this structure:
{
  "breakdown": {
    "hook": { "whatsWrong": "...", "whyItMatters": "...", "howToFix": "..." },
    "pacing": { "whatsWrong": "...", "whyItMatters": "...", "howToFix": "..." },
    "thumbnail": { "whatsWrong": "...", "whyItMatters": "...", "howToFix": "..." },
    "caption": { "whatsWrong": "...", "whyItMatters": "...", "howToFix": "..." }
  },
  "captionVariants": {
    "viral": "...",
    "emotional": "...",
    "curiosity": "..."
  }
}

RULES:
- If a score is > 80, "whatsWrong" should highlight a minor issue, not a catastrophic failure.
- TEXT RULES: Max 8-12 words per line. Simple, punchy, everyday language. Scannable.
`;

    const dynamicFallback = generateDeterministicFeedback(scores, caption);
    
    // Override caption variants with model-predicted captions if available
    if (pyResult.caption_text) dynamicFallback.captionVariants.viral = pyResult.caption_text;
    if (pyResult.emotional_text) dynamicFallback.captionVariants.emotional = pyResult.emotional_text;
    if (pyResult.curiosity_text) dynamicFallback.captionVariants.curiosity = pyResult.curiosity_text;

    let explanation = dynamicFallback;
    try {
      // Only call OpenAI if a real key exists
      if (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY !== "dummy") {
        const completion = await openai.chat.completions.create({
          messages: [{ role: "system", content: prompt }],
          model: "gpt-4o",
          response_format: { type: "json_object" }
        });
        explanation = JSON.parse(completion.choices[0].message.content || "{}");
      }
    } catch (e) {
      console.warn("OpenAI API call failed. Using fallback.", e);
    }

    const result = {
      overallScore,
      breakdown: {
        hook: { score: scores.hook, ...(explanation.breakdown?.hook || dynamicFallback.breakdown.hook) },
        pacing: { score: scores.pacing, ...(explanation.breakdown?.pacing || dynamicFallback.breakdown.pacing) },
        thumbnail: { score: scores.thumbnail, ...(explanation.breakdown?.thumbnail || dynamicFallback.breakdown.thumbnail) },
        caption: { score: scores.caption, ...(explanation.breakdown?.caption || dynamicFallback.breakdown.caption) },
      },
      captionVariants: explanation.captionVariants || dynamicFallback.captionVariants,
      advanced: {
        retentionCurve: [
          { time: '0s', retention: 100 },
          { time: '1s', retention: Math.min(100, scores.hook + 15) },
          { time: '2s', retention: scores.hook },
          { time: '3s', retention: Math.max(0, scores.hook - 10) },
          { time: '5s', retention: scores.pacing },
          { time: '10s', retention: Math.max(0, scores.pacing - 20) },
          { time: '15s', retention: Math.max(0, scores.pacing - 30) },
          { time: '30s', retention: Math.round(overallScore * 0.4) },
          { time: 'End', retention: Math.round(overallScore * 0.3) },
        ],
        predictedViews: {
          min: overallScore * 125,
          max: overallScore * 450,
        }
      }
    };

    return NextResponse.json(result);
  } catch (error) {
    console.error("Analysis Error:", error);
    return NextResponse.json({ error: "Analysis failed" }, { status: 500 });
  }
}
