"use client";

import React, { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { Upload, X, Film, Image as ImageIcon } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

import { SpotlightCard } from "./SpotlightCard";

interface UploadSectionProps {
  onAnalyze: (file: File | null, caption: string) => void;
  isAnalyzing: boolean;
}

export function UploadSection({ onAnalyze, isAnalyzing }: UploadSectionProps) {
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const [isFocused, setIsFocused] = useState(false);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles && acceptedFiles.length > 0) {
      setFile(acceptedFiles[0]);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "video/*": [".mp4", ".mov", ".avi", ".webm", ".mkv"],
      "image/*": [".jpeg", ".png", ".webp", ".jpg", ".gif"],
      "audio/*": [".mp3", ".wav", ".m4a", ".ogg"],
    },
    maxFiles: 1,
  });

  const handleRemoveFile = (e: React.MouseEvent) => {
    e.stopPropagation();
    setFile(null);
  };

  const handleSubmit = () => {
    onAnalyze(file, caption);
  };

  return (
    <SpotlightCard className="flex flex-col gap-8 w-full max-w-[480px] p-8 relative z-10">
      
      {/* Premium Header */}
      <div className="flex items-center justify-between pb-6 border-b border-border/40">
        <div className="flex items-center gap-3">
          <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
          <span className="text-xs uppercase tracking-[0.25em] font-bold text-foreground/80">Neural Ingestion</span>
        </div>
        <span className="text-[10px] font-mono tracking-widest text-muted-foreground/50">AWAITING MEDIA</span>
      </div>

      <div className="space-y-4">
        <label className="block text-xs font-bold tracking-widest text-muted-foreground uppercase">
          01. Media Source
        </label>
        <div
          {...getRootProps()}
          className={`relative group overflow-hidden border transition-all duration-500 ease-out cursor-pointer rounded-xl ${
            isDragActive
              ? "border-primary bg-primary/5 shadow-[0_0_30px_rgba(var(--primary),0.2)]"
              : "border-border/40 bg-card/20 hover:border-primary/40 hover:bg-card/40 hover:shadow-[0_8px_30px_rgba(0,0,0,0.5)]"
          }`}
          style={{ height: "160px" }}
        >
          {/* Accent line top */}
          <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-primary/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700" />
          
          <input {...getInputProps()} />
          
          <AnimatePresence mode="wait">
            {!file ? (
              <motion.div
                key="empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.3 }}
                className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center"
              >
                <div className="w-12 h-12 mb-4 rounded-full border border-border/50 flex items-center justify-center bg-background text-muted-foreground group-hover:text-primary transition-colors duration-500 group-hover:border-primary/50 group-hover:scale-110 shadow-sm">
                  <Upload className="w-5 h-5" />
                </div>
                <p className="text-base font-medium text-foreground/90">
                  Drag & drop your content here
                </p>
                <p className="text-[11px] text-muted-foreground tracking-widest uppercase mt-2">
                  MP4, MOV, JPG (Max 50MB)
                </p>
              </motion.div>
            ) : (
              <motion.div
                key="filled"
                initial={{ opacity: 0, scale: 1.02 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.4 }}
                className="absolute inset-0 flex items-center p-6 gap-6 bg-card/80 backdrop-blur-sm"
              >
                <div className="w-16 h-16 shrink-0 rounded-full bg-primary/20 border border-primary/40 flex items-center justify-center text-primary relative shadow-[0_0_20px_rgba(var(--primary),0.2)]">
                  {file.type.startsWith("video/") ? (
                    <Film className="w-8 h-8" />
                  ) : (
                    <ImageIcon className="w-8 h-8" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-lg font-bold text-foreground truncate">
                    {file.name}
                  </p>
                  <p className="text-sm text-muted-foreground mt-1 font-mono tracking-wider">
                    {(file.size / (1024 * 1024)).toFixed(2)} MB
                  </p>
                </div>
                <motion.div 
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 400, damping: 20, delay: 0.2 }}
                  className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center text-primary"
                >
                  <svg width="12" height="10" viewBox="0 0 12 10" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <motion.path 
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.4, delay: 0.3 }}
                      d="M1.5 5L4.5 8L10.5 2" 
                      stroke="currentColor" 
                      strokeWidth="2" 
                      strokeLinecap="round" 
                      strokeLinejoin="round"
                    />
                  </svg>
                </motion.div>
                <motion.button
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={handleRemoveFile}
                  className="p-3 bg-destructive/10 text-destructive hover:bg-destructive hover:text-destructive-foreground rounded-full transition-colors"
                >
                  <X className="w-5 h-5" />
                </motion.button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="space-y-4">
        <label className="block text-xs font-bold tracking-widest text-muted-foreground uppercase flex justify-between">
          <span>02. Caption / Context</span>
          <span className="text-muted-foreground/50 font-mono normal-case">{caption.length}/500</span>
        </label>
        <div className={`relative transition-all duration-500 border rounded-xl overflow-hidden ${isFocused ? 'border-primary/50 bg-card/40 shadow-[0_0_20px_rgba(var(--primary),0.1)]' : 'border-border/40 bg-card/20 hover:border-border/80'}`}>
            <textarea
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            placeholder="Type your intended caption or describe the video's context..."
            className="w-full h-32 p-6 bg-transparent border-none resize-none font-sans text-base leading-relaxed text-foreground placeholder:text-muted-foreground/50 focus:ring-0 focus:outline-none"
          />
        </div>
      </div>

      <motion.button
        onClick={handleSubmit}
        disabled={(!file && !caption) || isAnalyzing}
        whileHover={(!file && !caption) || isAnalyzing ? {} : { scale: 1.02, y: -2 }}
        whileTap={(!file && !caption) || isAnalyzing ? {} : { scale: 0.98 }}
        className="group relative w-full h-14 overflow-hidden bg-primary text-primary-foreground disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-300 hover:shadow-[0_10px_40px_-10px_rgba(var(--primary),0.8)] rounded-xl"
      >
        <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-500 ease-[cubic-bezier(0.19,1,0.22,1)]" />
        
        {/* Analyzing rotating gradient background */}
        <AnimatePresence>
          {isAnalyzing && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-0 bg-[conic-gradient(from_0deg,transparent_0_340deg,rgba(255,255,255,0.4)_360deg)] animate-[spin_2s_linear_infinite]"
            />
          )}
        </AnimatePresence>

        <span className="relative z-10 flex items-center justify-center gap-3 text-sm font-bold tracking-widest uppercase">
          {isAnalyzing ? (
             <motion.div
               animate={{ opacity: [0.4, 1, 0.4] }}
               transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
               className="flex items-center gap-2"
             >
               <span className="w-1.5 h-1.5 rounded-full bg-primary-foreground animate-pulse" />
               Processing Neural Data
             </motion.div>
          ) : (
            <>
              Initialize Analysis
              <motion.span
                className="inline-block"
                initial={{ x: 0 }}
                whileHover={{ x: 5 }}
              >
                →
              </motion.span>
            </>
          )}
        </span>
      </motion.button>
    </SpotlightCard>
  );
}
