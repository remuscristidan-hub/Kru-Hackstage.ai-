"use client";

import { MotionConfig } from "motion/react";

// design-system.md, Mișcare: la prefers-reduced-motion, motion/react oprește transform-urile și animațiile de layout
export function MotionRoot({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
