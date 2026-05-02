"use client";

import React from "react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";

interface RetentionData {
  time: string;
  retention: number;
}

interface RetentionCurveProps {
  data: RetentionData[];
  predictedMin: number;
  predictedMax: number;
}

export function RetentionCurve({ data, predictedMin, predictedMax }: RetentionCurveProps) {
  const formatNumber = (num: number) => {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + "M";
    if (num >= 1000) return (num / 1000).toFixed(1) + "k";
    return num.toString();
  };

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-background/90 border border-border/50 backdrop-blur-md px-4 py-3 shadow-2xl">
          <p className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1">Time: {label}</p>
          <p className="text-xl font-serif text-primary">
            {payload[0].value}% <span className="text-sm font-sans text-muted-foreground ml-1">retained</span>
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="flex flex-col h-full space-y-6">
      
      {/* Editorial Header */}
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4 pb-6 border-b border-border/30">
        <div>
          <h2 className="font-serif text-2xl lg:text-3xl font-normal text-foreground mb-1 whitespace-nowrap">Audience Retention</h2>
          <p className="text-[11px] text-muted-foreground tracking-[0.1em] font-bold uppercase">Predicted Retention Curve</p>
        </div>
        
        <div className="text-left xl:text-right">
          <p className="text-[10px] uppercase tracking-[0.2em] font-bold text-muted-foreground/70 mb-1">Estimated Reach</p>
          <div className="text-2xl lg:text-3xl font-light tabular-nums tracking-tighter text-primary whitespace-nowrap">
            {formatNumber(predictedMin)} <span className="text-muted-foreground/30 text-xl mx-1">—</span> {formatNumber(predictedMax)}
          </div>
        </div>
      </div>

      {/* The Minimal Graph */}
      <div className="flex-1 min-h-[300px] relative mt-4">
        {/* Glow behind graph */}
        <div className="absolute inset-0 bg-primary/5 blur-[50px] pointer-events-none rounded-full" />
        
        <ResponsiveContainer width="100%" height={300}>
          <AreaChart data={data} margin={{ top: 10, right: 0, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="colorRetention" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ff5500" stopOpacity={0.8} />
                <stop offset="60%" stopColor="#ff5500" stopOpacity={0.15} />
                <stop offset="100%" stopColor="#ff5500" stopOpacity={0} />
              </linearGradient>
              <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            <XAxis 
              dataKey="time" 
              stroke="#888888" 
              fontSize={10} 
              tickLine={false}
              axisLine={false}
              tickMargin={15}
              interval="preserveStartEnd"
            />
            <Tooltip 
              content={<CustomTooltip />}
              cursor={{ stroke: '#888888', strokeWidth: 1, strokeDasharray: '4 4' }}
            />
            <Area
              type="monotone"
              dataKey="retention"
              stroke="#ff5500"
              strokeWidth={4}
              fillOpacity={1}
              fill="url(#colorRetention)"
              animationDuration={2500}
              animationEasing="ease-out"
              filter="url(#glow)"
              dot={{ r: 4, fill: "#ff5500", strokeWidth: 0 }}
              activeDot={{ r: 7, strokeWidth: 2, stroke: "#ffffff", fill: "#ff5500" }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
