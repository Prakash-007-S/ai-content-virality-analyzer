"use client";

import React from "react";
import { Radar, RadarChart, PolarGrid, PolarAngleAxis, ResponsiveContainer, Tooltip } from "recharts";
import { motion } from "framer-motion";

interface RadarProps {
  data: {
    hook: { score: number };
    pacing: { score: number };
    thumbnail: { score: number };
    caption: { score: number };
  };
}

export function RadarAnalysis({ data }: RadarProps) {
  const chartData = [
    { subject: "Hook Strength", score: data.hook.score, fullMark: 100 },
    { subject: "Visual Pacing", score: data.pacing.score, fullMark: 100 },
    { subject: "Thumbnail Contrast", score: data.thumbnail.score, fullMark: 100 },
    { subject: "Semantic SEO", score: data.caption.score, fullMark: 100 },
    { subject: "Predicted Retention", score: Math.round((data.hook.score + data.pacing.score) / 2), fullMark: 100 },
  ];

  return (
    <div className="w-full h-[280px] md:h-[320px] relative flex flex-col items-center justify-center">
      {/* Background glow for the radar */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(var(--primary),0.15)_0%,transparent_70%)] pointer-events-none" />
      
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart cx="50%" cy="50%" outerRadius="65%" data={chartData}>
          <defs>
            <filter id="radarGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <PolarGrid stroke="#333333" strokeDasharray="3 3" />
          <PolarAngleAxis 
            dataKey="subject" 
            tick={{ fill: "#888888", fontSize: 10, fontWeight: 700, letterSpacing: "0.1em" }}
          />
          <Tooltip 
            contentStyle={{ backgroundColor: "#080808", border: "1px solid #333333", borderRadius: "8px", boxShadow: "0 10px 40px -10px rgba(0,0,0,0.5)" }}
            itemStyle={{ color: "#ff5500", fontWeight: "bold" }}
          />
          <Radar
            name="Your Media"
            dataKey="score"
            stroke="#ff5500"
            strokeWidth={2}
            fill="#ff5500"
            fillOpacity={0.2}
            isAnimationActive={true}
            animationDuration={2500}
            animationEasing="ease-out"
            filter="url(#radarGlow)"
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
