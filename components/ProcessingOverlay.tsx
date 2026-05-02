"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

const TELEMETRY_LINES = [
  "INITIALIZING NEURAL LINK...",
  "EXTRACTING MEDIA BUFFER...",
  "QUANTIZING VECTORS...",
  "SCANNING FOR FACE-PRESENCE PROBABILITY...",
  "ANALYZING MOTION INTENSITY DELTAS...",
  "COMPILING SEMANTIC KEYWORDS...",
  "CHECKING PACING CADENCE...",
  "CALCULATING VIRALITY INDEX...",
  "FINALIZING PROGNOSIS..."
];

export function ProcessingOverlay() {
  const [activeLine, setActiveLine] = useState(0);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    // Progress bar animation
    const progressInterval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 98) return prev;
        // Slow down as it gets closer to 100
        const increment = prev < 50 ? 5 : prev < 80 ? 2 : 0.5;
        return Math.min(99, prev + increment);
      });
    }, 100);

    // Telemetry text cycling
    const textInterval = setInterval(() => {
      setActiveLine((prev) => (prev < TELEMETRY_LINES.length - 1 ? prev + 1 : prev));
    }, 400);

    return () => {
      clearInterval(progressInterval);
      clearInterval(textInterval);
    };
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, backdropFilter: "blur(0px)" }}
      animate={{ opacity: 1, backdropFilter: "blur(40px)" }}
      exit={{ opacity: 0, backdropFilter: "blur(0px)" }}
      transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-background/80"
    >
      <div className="w-full max-w-2xl px-6 flex flex-col items-center relative">
        
        {/* Glow behind the overlay */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-primary/20 blur-[100px] rounded-full pointer-events-none" />

        <motion.div 
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="flex flex-col items-center w-full"
        >
          <div className="w-12 h-12 border-t-2 border-primary rounded-full animate-spin mb-8" />
          
          <div className="h-6 overflow-hidden mb-6 flex items-center justify-center relative w-full">
            <AnimatePresence mode="popLayout">
              <motion.span
                key={activeLine}
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: -20, opacity: 0 }}
                className="text-xs md:text-sm tracking-[0.3em] font-mono text-primary font-bold uppercase absolute text-center"
              >
                {TELEMETRY_LINES[activeLine]}
              </motion.span>
            </AnimatePresence>
          </div>

          <div className="w-full h-1 bg-border/50 rounded-full overflow-hidden relative">
            <motion.div 
              className="absolute left-0 top-0 bottom-0 bg-primary"
              initial={{ width: "0%" }}
              animate={{ width: `${progress}%` }}
              transition={{ ease: "linear", duration: 0.1 }}
            />
          </div>
          
          <div className="mt-4 flex justify-between w-full">
            <span className="text-[10px] font-mono text-muted-foreground tracking-widest">SYS.OVR</span>
            <span className="text-[10px] font-mono text-primary tracking-widest">{Math.floor(progress)}%</span>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
