"use client";

import { motion } from "framer-motion";
import { CheckCircle2, CloudSun, Droplets, Leaf, ScanLine, Wind } from "lucide-react";

/**
 * Illustrative phone mockup for the hero. Clearly labelled as an example
 * screen — the values are illustrative, not a real diagnosis.
 */
export function HeroVisual() {
  return (
    <div className="relative mx-auto w-full max-w-[400px] lg:max-w-[440px]">
      {/* glow */}
      <div className="absolute inset-0 -z-10 translate-y-8 scale-90 rounded-[3rem] bg-leaf-500/30 blur-3xl" aria-hidden />

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className="relative mx-auto w-[280px] rounded-[2.6rem] border border-white/15 bg-forest-950 p-3 shadow-2xl sm:w-[300px]"
      >
        <div className="overflow-hidden rounded-[2rem] bg-canvas">
          {/* status bar */}
          <div className="flex items-center justify-between bg-forest-900 px-5 pb-3 pt-4 text-white">
            <span className="text-xs font-semibold">Example screen</span>
            <span className="h-1.5 w-12 rounded-full bg-white/25" />
          </div>
          {/* photo area */}
          <div className="relative h-44 overflow-hidden bg-gradient-to-br from-forest-600 via-forest-500 to-leaf-500">
            <svg viewBox="0 0 300 180" className="absolute inset-0 h-full w-full" aria-hidden>
              <path d="M150 12C92 40 62 88 70 140c5 30 36 38 80 38s75-8 80-38c8-52-22-100-80-128Z" fill="#78b62f" />
              <path d="M150 30v148M150 70l-38 28M150 70l38 28M150 112l-30 24M150 112l30 24" stroke="#3d7f4e" strokeWidth="3" fill="none" strokeLinecap="round" />
              <circle cx="112" cy="122" r="9" fill="#8a6037" opacity=".85" />
              <circle cx="182" cy="96" r="7" fill="#8a6037" opacity=".8" />
              <circle cx="168" cy="138" r="5" fill="#8a6037" opacity=".75" />
            </svg>
            <motion.div
              className="absolute inset-x-6 h-0.5 bg-leaf-300 shadow-[0_0_12px_2px_rgba(182,224,124,0.8)]"
              animate={{ top: ["12%", "88%", "12%"] }}
              transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
            />
            <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-black/30 px-2 py-1 text-[10px] font-semibold text-white backdrop-blur">
              <ScanLine className="h-3 w-3" /> Checking photo
            </span>
          </div>
          {/* result */}
          <div className="space-y-3 p-4">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-leaf-600" />
              <span className="text-xs font-semibold text-forest-800">Photo quality: good</span>
            </div>
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wide text-ink-muted">Possible issue</p>
              <p className="font-display text-lg font-semibold text-forest-950">Leaf spot disease</p>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-forest-50">
              <div className="h-full w-[72%] rounded-full bg-wheat-500" />
            </div>
            <p className="text-[11px] leading-snug text-ink-muted">Not fully sure — take another photo or ask an expert before treating.</p>
          </div>
        </div>
      </motion.div>

      {/* floating weather chip */}
      <motion.div
        initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.4, duration: 0.5 }}
        className="absolute -right-2 top-16 hidden w-44 rounded-2xl bg-white p-3 shadow-lift sm:block"
      >
        <div className="flex items-center gap-2">
          <CloudSun className="h-5 w-5 text-wheat-500" />
          <span className="text-xs font-semibold text-forest-950">Spray advice</span>
        </div>
        <div className="mt-2 flex gap-3 text-[11px] text-ink-muted">
          <span className="inline-flex items-center gap-1"><Droplets className="h-3 w-3" />Rain later</span>
          <span className="inline-flex items-center gap-1"><Wind className="h-3 w-3" />Calm</span>
        </div>
      </motion.div>

      {/* floating language chip */}
      <motion.div
        initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.6, duration: 0.5 }}
        className="absolute -left-6 top-40 hidden items-center gap-2 rounded-2xl bg-white px-3 py-2.5 shadow-lift sm:flex"
      >
        <span className="grid h-8 w-8 place-items-center rounded-xl bg-forest-50"><Leaf className="h-4 w-4 text-forest-600" /></span>
        <span className="text-xs font-semibold leading-tight text-forest-950">తెలుగు · हिन्दी<br /><span className="font-medium text-ink-muted">English</span></span>
      </motion.div>
    </div>
  );
}
