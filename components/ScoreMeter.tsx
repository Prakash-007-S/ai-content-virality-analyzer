"use client";

import React, { useEffect, useState } from "react";
import { motion, useSpring, useTransform, animate } from "framer-motion";

interface ScoreMeterProps {
  score: number;
}

export function ScoreMeter({ score }: ScoreMeterProps) {
  const [animatedScore, setAnimatedScore] = useState(0);

  // High-stiffness spring for that premium "heavy" physics feel
  const springValue = useSpring(0, {
    stiffness: 40,
    damping: 15,
    mass: 1.2
  });

  useEffect(() => {
    springValue.set(score);
    
    // Animate the actual number display alongside the spring
    const controls = animate(0, score, {
      duration: 2,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (value) => {
        setAnimatedScore(Math.round(value));
      }
    });
    
    return controls.stop;
  }, [score, springValue]);

  // Convert score (0-100) to an angle for a 180-degree gauge (or 240 degrees)
  // Let's use a 240-degree dial: -120deg to +120deg
  const rotation = useTransform(springValue, [0, 100], [-120, 120]);

  const tickMarks = Array.from({ length: 41 }, (_, i) => i); // 40 segments = 41 ticks

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
      className="relative w-full max-w-[400px] aspect-square flex flex-col items-center justify-center p-8"
    >
      {/* Background ambient glow - pulses on load */}
      <motion.div 
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: [0, 1, 0.6], scale: [0.8, 1.1, 1] }}
        transition={{ duration: 2, ease: "easeOut" }}
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[70%] h-[70%] bg-primary/20 rounded-full blur-[80px] pointer-events-none" 
      />

      <div className="relative w-full h-full flex items-center justify-center">
        {/* Dial Ticks SVG */}
        <svg viewBox="-150 -150 300 300" className="absolute inset-0 w-full h-full overflow-visible">
          {tickMarks.map((tick, i) => {
            // angle from -120 to +120
            const angle = -120 + (i * 240) / 40;
            const isMajor = i % 10 === 0;
            const isMedium = i % 5 === 0 && !isMajor;
            const length = isMajor ? 18 : isMedium ? 12 : 6;
            const strokeWidth = isMajor ? 2.5 : 1;
            const radius = 130;
            
            // Calculate opacity based on if the current score has passed this tick
            // We use standard React state since SVG elements can't easily map motion values to multiple elements without complex setups
            const tickScore = (i * 100) / 40;
            const isPassed = animatedScore >= tickScore;

            return (
              <g key={i} transform={`rotate(${angle}) translate(0, -${radius})`}>
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2={length}
                  stroke={isPassed ? "var(--color-primary)" : "hsl(var(--muted-foreground) / 0.2)"}
                  strokeWidth={strokeWidth}
                  className="transition-colors duration-500"
                />
              </g>
            );
          })}
        </svg>

        {/* The Needle/Arc Mechanism */}
        <svg viewBox="-150 -150 300 300" className="absolute inset-0 w-full h-full drop-shadow-[0_0_20px_rgba(var(--primary),0.3)]">
           {/* Center Pivot */}
           <circle cx="0" cy="0" r="8" fill="var(--color-primary)" />
           <circle cx="0" cy="0" r="16" fill="transparent" stroke="var(--color-primary)" strokeWidth="1" opacity="0.5" />
           
           <motion.g style={{ rotate: rotation }}>
             {/* The Needle */}
             <path 
               d="M -3 0 L 3 0 L 1 -110 L -1 -110 Z" 
               fill="var(--color-primary)" 
             />
             <circle cx="0" cy="-110" r="4" fill="var(--color-primary)" />
           </motion.g>
        </svg>

        {/* Central Typography */}
        <div className="absolute top-[60%] flex flex-col items-center justify-center transform -translate-y-1/2 mt-4">
          <span className="font-serif text-[6rem] leading-none font-normal tracking-tight text-foreground drop-shadow-2xl">
            {animatedScore}
          </span>
          <span className="text-xs font-bold tracking-[0.3em] uppercase text-primary mt-1">
            Virality Index
          </span>
        </div>
      </div>
    </motion.div>
  );
}
