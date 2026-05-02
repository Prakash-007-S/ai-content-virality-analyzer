"use client";

import React, { useState } from "react";
import { UploadSection } from "@/components/UploadSection";
import { ScoreMeter } from "@/components/ScoreMeter";
import { InsightCard } from "@/components/InsightCard";
import { RetentionCurve } from "@/components/RetentionCurve";
import { RadarAnalysis } from "@/components/RadarAnalysis";
import { SpotlightCard } from "@/components/SpotlightCard";
import { ProcessingOverlay } from "@/components/ProcessingOverlay";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";

export default function Home() {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<any>(null);

  const handleAnalyze = async (file: File | null, caption: string) => {
    setIsAnalyzing(true);
    setResult(null);

    try {
      const formData = new FormData();
      if (file) formData.append("file", file);
      if (caption) formData.append("caption", caption);

      const res = await fetch("/api/analyze", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) throw new Error("Analysis failed");

      const data = await res.json();
      setResult(data);
    } catch (error) {
      console.error(error);
      toast.error("Analysis protocol failed", {
        description: "Please verify your media source and try again.",
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <main className="min-h-screen bg-background relative overflow-x-hidden selection:bg-primary/30">
      
      <AnimatePresence>
        {isAnalyzing && <ProcessingOverlay />}
      </AnimatePresence>

      {/* Cinematic Animated Ambient Background */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        {/* Deep background grid */}
        <div 
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage: `
              linear-gradient(to right, hsl(var(--border) / 0.3) 1px, transparent 1px),
              linear-gradient(to bottom, hsl(var(--border) / 0.3) 1px, transparent 1px)
            `,
            backgroundSize: '40px 40px',
            maskImage: 'radial-gradient(ellipse 70% 70% at 50% 50%, black 20%, transparent 100%)',
            WebkitMaskImage: 'radial-gradient(ellipse 70% 70% at 50% 50%, black 20%, transparent 100%)'
          }}
        />
        
        {/* Drifting Volcanic Amber Orb */}
        <motion.div
          animate={{
            x: ["-20%", "20%", "-10%", "-20%"],
            y: ["-20%", "10%", "20%", "-20%"],
            scale: [1, 1.2, 0.9, 1],
          }}
          transition={{
            duration: 20,
            repeat: Infinity,
            ease: "linear"
          }}
          className="absolute top-1/4 left-1/4 w-[800px] h-[800px] bg-primary/5 rounded-full blur-[150px] mix-blend-screen"
        />

        {/* Drifting Deep Red/Crimson Orb */}
        <motion.div
          animate={{
            x: ["20%", "-20%", "10%", "20%"],
            y: ["20%", "-10%", "-20%", "20%"],
            scale: [0.9, 1.1, 1.3, 0.9],
          }}
          transition={{
            duration: 25,
            repeat: Infinity,
            ease: "linear"
          }}
          className="absolute bottom-1/4 right-1/4 w-[600px] h-[600px] bg-red-500/5 rounded-full blur-[120px] mix-blend-screen"
        />
      </div>
      {/* Subtle Grain Overlay */}
      <div className="fixed inset-0 opacity-[0.015] pointer-events-none z-0 bg-[url('data:image/svg+xml,%3Csvg viewBox=%220 0 200 200%22 xmlns=%22http://www.w3.org/2000/svg%22%3E%3Cfilter id=%22noiseFilter%22%3E%3CfeTurbulence type=%22fractalNoise%22 baseFrequency=%220.65%22 numOctaves=%223%22 stitchTiles=%22stitch%22/%3E%3C/filter%3E%3Crect width=%22100%25%22 height=%22100%25%22 filter=%22url(%23noiseFilter)%22/%3E%3C/svg%3E')]" />

      <div className="max-w-[1400px] mx-auto px-6 py-12 lg:py-24 relative z-10">
        
        {/* Header - Always visible, small */}
        <header className="mb-20 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-2 h-2 bg-primary animate-pulse" />
            <span className="text-[10px] uppercase tracking-[0.3em] font-bold text-muted-foreground">Go Viral AI</span>
          </div>
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground/50 font-mono">
            V 2.0.1 // PROD
          </div>
        </header>

        <AnimatePresence mode="wait">
          {!result ? (
            <motion.div
              key="input-phase"
              initial="hidden"
              animate="show"
              exit={{ opacity: 0, y: -20, transition: { duration: 0.3 } }}
              variants={{
                hidden: { opacity: 0 },
                show: { opacity: 1, transition: { staggerChildren: 0.12 } }
              }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-24 items-center"
            >
              <div className="lg:col-span-7 space-y-12">
                <div className="space-y-8">
                  <motion.div
                    variants={{ hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } }}
                    transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <h1 className="font-serif text-6xl md:text-8xl font-normal text-foreground leading-[0.9] tracking-tight">
                      Predict <br />
                      <span className="italic text-muted-foreground/80">&</span> Optimize
                    </h1>
                  </motion.div>
                  
                  <motion.p 
                    variants={{ hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } }}
                    transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
                    className="text-lg text-muted-foreground max-w-md leading-relaxed"
                  >
                    Upload your raw media. Our neural architecture dissects hook strength, visual pacing, and semantic retention to engineer algorithmic dominance.
                  </motion.p>
                </div>

                {/* Floating Neural Badges */}
                <motion.div 
                  variants={{ hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } }}
                  transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
                  className="flex flex-wrap gap-3"
                >
                  <motion.div whileHover={{ scale: 1.05 }} className="px-4 py-2 rounded-full border border-border/50 bg-card/40 backdrop-blur-md flex items-center gap-2 shadow-sm">
                    <span className="text-primary text-sm">✦</span>
                    <span className="text-[11px] font-bold tracking-widest uppercase text-foreground/80">Vision V2.4 Active</span>
                  </motion.div>
                  <motion.div whileHover={{ scale: 1.05 }} className="px-4 py-2 rounded-full border border-border/50 bg-card/40 backdrop-blur-md flex items-center gap-2 shadow-sm">
                    <span className="text-primary text-sm animate-pulse">⚡</span>
                    <span className="text-[11px] font-bold tracking-widest uppercase text-foreground/80">Sub-ms Analysis</span>
                  </motion.div>
                  <motion.div whileHover={{ scale: 1.05 }} className="px-4 py-2 rounded-full border border-border/50 bg-card/40 backdrop-blur-md flex items-center gap-2 shadow-sm">
                    <span className="text-primary text-sm">🎯</span>
                    <span className="text-[11px] font-bold tracking-widest uppercase text-foreground/80">99.8% Accuracy</span>
                  </motion.div>
                </motion.div>
              </div>

              {/* Asymmetric Right: Upload Utility */}
              <motion.div
                variants={{ hidden: { opacity: 0, x: 20 }, show: { opacity: 1, x: 0 } }}
                transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
                className="lg:col-span-5 flex justify-end"
              >
                <UploadSection onAnalyze={handleAnalyze} isAnalyzing={isAnalyzing} />
              </motion.div>
            </motion.div>
          ) : (
            <motion.div
              key="analysis-phase"
              initial="hidden"
              animate="show"
              variants={{
                hidden: { opacity: 0 },
                show: { opacity: 1, transition: { staggerChildren: 0.1 } }
              }}
              className="space-y-24"
            >
              {/* Top Section: The Dial and Reset */}
              <motion.div 
                variants={{ hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0, transition: { duration: 0.8, ease: [0.16, 1, 0.3, 1] } } }}
                className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 border-b border-border/40 pb-12 items-center"
              >
                <div className="lg:col-span-5 space-y-8">
                  <div>
                    <h2 className="font-serif text-4xl md:text-5xl font-normal mb-4">Diagnostic Complete</h2>
                    <p className="text-muted-foreground text-sm leading-relaxed max-w-md">
                      Analysis across 4 core vectors confirms optimization pathways. Below is your algorithmic prognosis and required adjustments.
                    </p>
                  </div>

                  {/* Telemetry HUD */}
                  <div className="space-y-3 pt-4 border-t border-border/20">
                    <div className="flex gap-3 items-center">
                      <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                      <span className="text-[10px] uppercase font-mono tracking-widest text-muted-foreground/80">
                        <strong className="text-foreground">Frame Analysis:</strong> Identifies dead zones to stop swipe-aways
                      </span>
                    </div>
                    <div className="flex gap-3 items-center">
                      <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" style={{ animationDelay: '0.2s' }} />
                      <span className="text-[10px] uppercase font-mono tracking-widest text-muted-foreground/80">
                        <strong className="text-foreground">Semantic Mapping:</strong> Extracts keywords to trigger FYP algorithm
                      </span>
                    </div>
                    <div className="flex gap-3 items-center">
                      <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" style={{ animationDelay: '0.4s' }} />
                      <span className="text-[10px] uppercase font-mono tracking-widest text-muted-foreground/80">
                        <strong className="text-foreground">Pacing Diagnostics:</strong> Maps cut-frequency to maximize retention
                      </span>
                    </div>
                  </div>

                  <button 
                    onClick={() => setResult(null)}
                    className="group flex items-center gap-3 text-xs uppercase tracking-[0.2em] font-bold text-primary hover:text-foreground transition-colors pt-4"
                  >
                    <span className="w-6 h-[1px] bg-primary group-hover:bg-foreground transition-colors" />
                    New Analysis
                  </button>
                </div>
                
                <motion.div 
                  className="lg:col-span-7"
                  whileHover={{ y: -4, scale: 1.01 }}
                  transition={{ type: "spring", stiffness: 400, damping: 25 }}
                >
                  <SpotlightCard className="flex flex-col md:flex-row items-center justify-center gap-8 md:gap-12 w-full p-8 md:p-12">
                    <div className="flex-1 w-full min-w-[250px]">
                      <RadarAnalysis data={result.breakdown} />
                    </div>
                    <div className="flex-shrink-0 relative">
                      {/* Technical frame border */}
                      <div className="absolute -inset-4 border border-border/20 rounded-full border-dashed animate-[spin_60s_linear_infinite]" />
                      <ScoreMeter score={result.overallScore} />
                    </div>
                  </SpotlightCard>
                </motion.div>
              </motion.div>

              {/* Middle Section: Insights & Retention */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-16 lg:gap-24">
                
                {/* Left: Modular Typographic Panels */}
                <motion.div 
                  variants={{ hidden: { opacity: 0, x: -20 }, show: { opacity: 1, x: 0, transition: { duration: 0.8, ease: [0.16, 1, 0.3, 1] } } }}
                  className="lg:col-span-7 flex flex-col"
                >
                  <div className="mb-8 flex items-center justify-between">
                    <h3 className="text-xs uppercase tracking-[0.3em] font-bold text-muted-foreground/70">Vector Analysis</h3>
                  </div>
                  
                  <div className="flex flex-col">
                    <InsightCard 
                      title="Hook Sequence" 
                      score={result.breakdown.hook.score}
                      whatsWrong={result.breakdown.hook.whatsWrong}
                      whyItMatters={result.breakdown.hook.whyItMatters}
                      howToFix={result.breakdown.hook.howToFix}
                    />
                    <InsightCard 
                      title="Rhythmic Pacing" 
                      score={result.breakdown.pacing.score}
                      whatsWrong={result.breakdown.pacing.whatsWrong}
                      whyItMatters={result.breakdown.pacing.whyItMatters}
                      howToFix={result.breakdown.pacing.howToFix}
                    />
                    <InsightCard 
                      title="Visual Hierarchy" 
                      score={result.breakdown.thumbnail.score}
                      whatsWrong={result.breakdown.thumbnail.whatsWrong}
                      whyItMatters={result.breakdown.thumbnail.whyItMatters}
                      howToFix={result.breakdown.thumbnail.howToFix}
                    />
                    <InsightCard 
                      title="Semantic SEO" 
                      score={result.breakdown.caption.score}
                      whatsWrong={result.breakdown.caption.whatsWrong}
                      whyItMatters={result.breakdown.caption.whyItMatters}
                      howToFix={result.breakdown.caption.howToFix}
                    />
                  </div>
                </motion.div>

                {/* Right: Curve and Output */}
                <motion.div 
                  variants={{ hidden: { opacity: 0, x: 20 }, show: { opacity: 1, x: 0, transition: { duration: 0.8, ease: [0.16, 1, 0.3, 1] } } }}
                  className="lg:col-span-5 space-y-20"
                >
                  {/* Custom Graph */}
                  <motion.div whileHover={{ y: -4, scale: 1.01 }} transition={{ type: "spring", stiffness: 400, damping: 25 }}>
                    <SpotlightCard className="p-10 -mx-6 md:mx-0">
                      <RetentionCurve 
                        data={result.advanced.retentionCurve} 
                        predictedMin={result.advanced.predictedViews.min}
                        predictedMax={result.advanced.predictedViews.max}
                      />
                    </SpotlightCard>
                  </motion.div>

                  {/* Typographic Caption Generator */}
                  <div className="space-y-8">
                    <h3 className="text-xs uppercase tracking-[0.3em] font-bold text-muted-foreground/70">Generated Semantics</h3>
                    
                    <div className="space-y-6">
                      {Object.entries(result.captionVariants).map(([type, text]) => (
                        <motion.div 
                          key={type} 
                          whileHover={{ y: -4, scale: 1.015 }}
                          transition={{ type: "spring", stiffness: 400, damping: 25 }}
                        >
                          <SpotlightCard className="group">
                            <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary scale-y-0 group-hover:scale-y-100 transition-transform origin-top duration-300 z-20" />
                            <div className="relative z-10 p-8">
                              <h4 className="text-[10px] uppercase tracking-[0.2em] font-bold text-primary mb-4">{type} protocol</h4>
                              <p className="text-sm font-medium leading-relaxed tracking-wide">{text as React.ReactNode}</p>
                            </div>
                          </SpotlightCard>
                        </motion.div>
                      ))}
                    </div>
                  </div>

                </motion.div>
              </div>

            </motion.div>
          )}
        </AnimatePresence>

        {/* Live Ticker */}
        {!result && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1, duration: 1 }}
            className="absolute bottom-8 left-0 w-full overflow-hidden flex items-center gap-8 pointer-events-none opacity-40 border-t border-border/20 pt-4"
          >
            <motion.div
              animate={{ x: ["0%", "-50%"] }}
              transition={{ repeat: Infinity, duration: 20, ease: "linear" }}
              className="flex whitespace-nowrap gap-12 text-[10px] uppercase font-mono tracking-widest text-muted-foreground"
            >
              <span>Analyzing Hook Vector [UID: 894]</span>
              <span className="text-primary">● Processing Media UID: 102</span>
              <span>Semantic Extraction Active</span>
              <span>Evaluating Rhythmic Pacing...</span>
              <span className="text-primary">● Compiling Neural Report</span>
              
              {/* Duplicate for seamless loop */}
              <span>Analyzing Hook Vector [UID: 894]</span>
              <span className="text-primary">● Processing Media UID: 102</span>
              <span>Semantic Extraction Active</span>
              <span>Evaluating Rhythmic Pacing...</span>
              <span className="text-primary">● Compiling Neural Report</span>
            </motion.div>
          </motion.div>
        )}
      </div>
    </main>
  );
}
