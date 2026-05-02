"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AlertTriangle, TrendingUp, Minus } from "lucide-react";
import { SpotlightCard } from "./SpotlightCard";

interface InsightCardProps {
  title: string;
  score: number;
  whatsWrong: string;
  whyItMatters: string;
  howToFix: string;
}

export function InsightCard({
  title,
  score,
  whatsWrong,
  whyItMatters,
  howToFix,
}: InsightCardProps) {
  const [isHovered, setIsHovered] = useState(false);

  const status = score >= 80 ? "excellent" : score >= 60 ? "warning" : "critical";
  
  const statusConfig = {
    excellent: { color: "text-emerald-500", bg: "bg-emerald-500/10", border: "border-emerald-500/20", icon: TrendingUp },
    warning: { color: "text-amber-500", bg: "bg-amber-500/10", border: "border-amber-500/20", icon: Minus },
    critical: { color: "text-destructive", bg: "bg-destructive/10", border: "border-destructive/20", icon: AlertTriangle }
  };

  const Icon = statusConfig[status].icon;

  return (
    <motion.div 
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: "-50px" }}
      variants={{
        hidden: { opacity: 0, y: 20 },
        visible: { 
          opacity: 1, 
          y: 0, 
          transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1], staggerChildren: 0.1 } 
        }
      }}
      className="mb-6"
    >
      <motion.div 
        whileHover={{ scale: 1.015, y: -4 }} 
        transition={{ type: "spring", stiffness: 400, damping: 25 }}
      >
        <SpotlightCard className="cursor-default">
          <motion.div 
            className="absolute left-0 top-0 bottom-0 w-1 bg-primary z-20"
            initial={{ opacity: 0 }}
            animate={{ opacity: isHovered ? 1 : 0 }}
            transition={{ duration: 0.3 }}
          />
          <div 
            className="relative z-10 flex flex-col py-8 px-8"
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
          >
            <div className="relative z-10 flex flex-col">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-8 mb-8">
                
                <motion.div variants={{ hidden: { opacity: 0, y: 10 }, visible: { opacity: 1, y: 0 } }} className="flex-shrink-0 w-full md:w-64 flex flex-col">
                  <div className="flex items-center gap-4 mb-2">
                    <span className="font-serif text-6xl md:text-7xl font-normal tabular-nums tracking-tighter text-foreground">
                      {score}<span className="text-4xl md:text-5xl text-muted-foreground/50">%</span>
                    </span>
                  </div>
                  
                  <div className="w-full h-[2px] bg-border/40 mt-2 mb-4 overflow-hidden relative max-w-[120px] rounded-full">
                    <motion.div 
                      initial={{ width: 0 }}
                      whileInView={{ width: `${score}%` }}
                      viewport={{ once: true }}
                      transition={{ duration: 1.5, ease: [0.22, 1, 0.36, 1], delay: 0.2 }}
                      className={`absolute left-0 top-0 bottom-0 ${statusConfig[status].color.replace('text-', 'bg-')} opacity-80`}
                    />
                  </div>

                  <div className="flex items-center gap-3">
                    <div className={`p-1.5 rounded-md ${statusConfig[status].bg} ${statusConfig[status].border} border`}>
                      <Icon className={`w-4 h-4 ${statusConfig[status].color}`} />
                    </div>
                    <h3 className="text-sm font-bold tracking-[0.2em] uppercase text-muted-foreground">
                      {title}
                    </h3>
                  </div>
                </motion.div>

                <div className="flex-1 space-y-5 mt-2 md:mt-0">
                  <motion.div variants={{ hidden: { opacity: 0, y: 10 }, visible: { opacity: 1, y: 0 } }} className="flex gap-4 items-start">
                    <span className="text-destructive mt-0.5 shrink-0 text-lg">❌</span>
                    <div>
                      <p className="text-xl text-foreground font-bold leading-snug">
                        {whatsWrong}
                      </p>
                    </div>
                  </motion.div>

                  <motion.div variants={{ hidden: { opacity: 0, y: 5 }, visible: { opacity: 1, y: 0 } }} className="h-[1px] w-full bg-border/40" />

                  <motion.div variants={{ hidden: { opacity: 0, y: 10 }, visible: { opacity: 1, y: 0 } }} className="flex gap-4 items-start">
                    <span className="text-muted-foreground mt-0.5 shrink-0 text-lg">⚠️</span>
                    <div>
                      <p className="text-sm text-muted-foreground font-medium leading-relaxed">
                        {whyItMatters}
                      </p>
                    </div>
                  </motion.div>
                </div>
              </div>

              <motion.div 
                variants={{ hidden: { opacity: 0, y: 10 }, visible: { opacity: 1, y: 0 } }}
                animate={{ 
                  backgroundColor: isHovered ? 'hsl(var(--primary) / 0.15)' : 'hsl(var(--primary) / 0.05)',
                  borderColor: isHovered ? 'var(--color-primary)' : 'hsl(var(--primary) / 0.2)',
                  y: isHovered ? -2 : 0,
                  boxShadow: isHovered ? '0 10px 40px -10px rgba(var(--color-primary), 0.2)' : 'none'
                }}
                transition={{ duration: 0.3 }}
                className="w-full flex gap-4 items-start p-6 md:p-8 rounded-xl border mt-2 relative overflow-hidden"
              >
                <div className="absolute left-6 top-1/2 -translate-y-1/2 w-12 h-12 bg-primary/20 blur-xl rounded-full pointer-events-none" />
                
                <span className="text-primary mt-1 shrink-0 text-2xl animate-pulse relative z-10">✅</span>
                <div className="relative z-10">
                  <motion.span 
                    animate={{ color: isHovered ? 'var(--color-primary)' : 'hsl(var(--primary) / 0.8)' }}
                    className="text-[11px] uppercase tracking-[0.25em] font-bold block mb-2"
                  >
                    Recommended Fix
                  </motion.span>
                  <motion.p 
                    animate={{ color: isHovered ? 'hsl(var(--foreground))' : 'hsl(var(--foreground) / 0.9)' }}
                    className="text-lg font-bold leading-relaxed"
                  >
                    {howToFix}
                  </motion.p>
                </div>
              </motion.div>

            </div>
          </div>
        </SpotlightCard>
      </motion.div>
    </motion.div>
  );
}
