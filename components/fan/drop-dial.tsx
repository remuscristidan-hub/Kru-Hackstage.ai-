"use client";

import { motion, useReducedMotion } from "motion/react";
import { ArrowUp } from "lucide-react";
import { CLIP_MS, type DropPhase } from "@/hooks/use-drop";

// RecordButton din componente.md (84 px, inel snow de 4 px, miez pink de 64 px), aici doar indicator:
// filmarea pornește singură la starts_at, deci nu e buton și nu are ce apăsa
export function RecordDial({ phase, secondsLeft }: { phase: DropPhase; secondsLeft: number }) {
  const reduce = useReducedMotion();
  const filming = phase === "recording" || phase === "uploading";
  // la reduced motion inelul sare din secundă în secundă, după același secondsLeft ca REC-ul
  const done = Math.min(1, Math.max(0, 1 - (secondsLeft * 1000) / CLIP_MS));

  return (
    <div aria-hidden className="relative size-21">
      {/* începutul filmării: un singur val pleacă din buton. hidden la reduced motion: fără animație ar rămâne un inel fix */}
      {phase === "recording" && (
        <span className="absolute inset-0 animate-ripple rounded-full border-2 border-pink motion-reduce:hidden" />
      )}
      <span
        className={`absolute inset-0 rounded-full border-4 transition-colors duration-250 ${filming ? "border-snow/30" : "border-snow"}`}
      />
      {filming && (
        <svg viewBox="0 0 84 84" className="absolute inset-0 -rotate-90 text-lime">
          {/* inelul se umple cât durează clipul (CLIP_MS), pornit odată cu faza recording; un retry din eroare îl găsește deja plin */}
          <motion.circle
            cx={42}
            cy={42}
            r={40}
            fill="none"
            stroke="currentColor"
            strokeWidth={4}
            // butt: cu round, la pathLength 0 Chrome și Safari desenează un punct lime înainte să pornească inelul
            strokeLinecap="butt"
            initial={{ pathLength: phase === "recording" ? 0 : 1 }}
            animate={{ pathLength: reduce && phase === "recording" ? done : 1 }}
            transition={reduce ? { duration: 0 } : { duration: CLIP_MS / 1000, ease: "linear" }}
          />
        </svg>
      )}
      <span className="absolute inset-2.5 flex items-center justify-center rounded-full bg-pink text-black">
        {phase === "uploading" && <ArrowUp size={26} className="animate-beat" />}
      </span>
    </div>
  );
}
