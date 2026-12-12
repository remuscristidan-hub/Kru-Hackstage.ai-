"use client";

import { useState } from "react";

// „+1” la clipuri și la fani, „+10” la puncte: diferența urcă lângă cifră și se stinge (animate-float-up).
// Valoarea de dinainte stă în state, nu în ref, ca render-ul să rămână pur; prima valoare nu face bump.
// Doar decor (aria-hidden): cifra de lângă e cea care se citește. Pune clase de poziție (absolute) din afară
export function FloatBump({ value, className = "" }: { value: number; className?: string }) {
  const [prev, setPrev] = useState(value);
  const [bump, setBump] = useState<{ key: number; delta: number } | null>(null);
  if (value !== prev) {
    setPrev(value);
    if (value > prev) setBump({ key: value, delta: value - prev });
  }
  if (!bump) return null;
  // key nou = animația pornește din nou; opacity-0: fără animație (reduced motion) nu se vede nimic
  return (
    <span key={bump.key} aria-hidden className={`pointer-events-none absolute animate-float-up opacity-0 ${className}`}>
      +{bump.delta}
    </span>
  );
}
