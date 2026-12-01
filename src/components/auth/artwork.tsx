"use client";

import { motion, useReducedMotion } from "framer-motion";

export function WelcomeArtwork() {
  const reduce = useReducedMotion();
  return (
    <div className="relative mx-auto w-full max-w-md" aria-hidden="true">
      <svg viewBox="0 0 480 360" className="h-auto w-full">
        <rect width="480" height="360" rx="36" className="fill-background" />
        <circle cx="390" cy="64" r="28" className="fill-warning" />
        <path d="M40 250h400" className="stroke-border" strokeWidth="2" />
        <path d="M48 250c40-70 90-108 150-108 42 0 62 22 96 22 52 0 78-46 138-46" className="stroke-primary" fill="none" strokeWidth="3" strokeLinecap="round" />
        <rect x="168" y="168" width="132" height="82" rx="22" className="fill-primary" />
        <path d="M184 194h46M184 212h28" className="stroke-primary-foreground" strokeWidth="4" strokeLinecap="round" />
        <circle cx="118" cy="196" r="22" className="fill-foreground" />
        <path d="M96 250c8-34 22-48 44-48h28c10 24 10 42 4 48" className="fill-foreground" />
        <rect x="86" y="228" width="28" height="22" rx="6" className="fill-accent" />
        <rect x="318" y="150" width="18" height="100" rx="6" className="fill-foreground/80" />
        <rect x="344" y="118" width="18" height="132" rx="6" className="fill-foreground" />
        <rect x="370" y="138" width="18" height="112" rx="6" className="fill-primary/80" />
      </svg>
      <motion.span
        className="absolute top-8 left-10 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground"
        animate={reduce ? undefined : { y: [0, -6, 0] }}
        transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
      >
        UK
      </motion.span>
    </div>
  );
}

export function EmailArtwork() {
  const reduce = useReducedMotion();
  return (
    <div className="mx-auto w-full max-w-xs" aria-hidden="true">
      <svg viewBox="0 0 320 240" className="h-auto w-full overflow-visible">
        <rect x="28" y="58" width="264" height="150" rx="28" className="fill-card" />
        <path d="M48 86h224" className="stroke-border" strokeWidth="2" />
        <motion.g
          animate={reduce ? undefined : { y: [18, 0], opacity: [0, 1] }}
          transition={{ duration: 1.4, repeat: Infinity, repeatDelay: 1.1, ease: [0.22, 1, 0.36, 1] }}
        >
          <rect x="78" y="78" width="164" height="104" rx="18" className="fill-background stroke-primary" strokeWidth="3" />
          <path d="M86 92l74 48 74-48" className="stroke-primary" fill="none" strokeWidth="3" strokeLinejoin="round" />
        </motion.g>
        <circle cx="250" cy="64" r="16" className="fill-accent" />
        <path d="M243 64l5 5 10-11" className="stroke-accent-foreground" fill="none" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    </div>
  );
}
