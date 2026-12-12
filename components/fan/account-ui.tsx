"use client";

import { useEffect } from "react";
import { type HTMLMotionProps, motion, useAnimate, useIsPresent, useReducedMotion } from "motion/react";
import { Camera, Check, Ellipsis, X } from "lucide-react";
import { enter, slow, staggerDelay } from "@/components/fan/motion";

// Piesele vizuale ale fluxului de cont (components/fan/account-flow.tsx). Fără logică: doar ce se vede

// un pas al fluxului, copilul direct din AnimatePresence. Cât pleacă (150 ms) e inert: un dublu-tap pe butonul vechi
// nu mai trimite a doua oară cererea (ex. POST /api/me/photo), iar cititorul de ecran nu mai citește pasul vechi
// pointer-events-none: rezerva pentru browserele fără inert (Safari sub 15.5)
export function StepScreen({ className, ...props }: HTMLMotionProps<"div">) {
  const present = useIsPresent();
  return <motion.div {...props} inert={!present} className={present ? className : `${className ?? ""} pointer-events-none`} />;
}

// bara de pași: un segment pe pas, care se umple de la stânga (scaleX, nu width). Textul „Step N of 4” rămâne pentru cititorul de ecran
export function StepBar({ filled, total = 4 }: { filled: number; total?: number }) {
  return (
    <div aria-hidden className="flex gap-1">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-snow/12">
          <motion.span
            className="block size-full origin-left rounded-full bg-lime"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: i < filled ? 1 : 0 }}
            transition={{ ...slow, delay: staggerDelay(i) }}
          />
        </span>
      ))}
    </div>
  );
}

// bifa care se desenează. Input-ul real (sr-only, cu clasa peer) e chiar înaintea ei, deci focusul se vede aici.
// pathLength nu e oprit de MotionConfig la reduced motion, de-asta tranziția devine 0
export function CheckBox({ checked }: { checked: boolean }) {
  const reduce = useReducedMotion();
  return (
    <span
      aria-hidden
      className={`flex size-6 shrink-0 items-center justify-center rounded-sticker border-2 transition-colors duration-150 peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-pink ${checked ? "border-lime bg-lime text-ink" : "border-snow/70"}`}
    >
      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
        <motion.path
          d="M4 12l5 5L20 6"
          initial={false}
          animate={{ pathLength: checked ? 1 : 0, opacity: checked ? 1 : 0 }}
          transition={reduce ? { duration: 0 } : enter}
        />
      </svg>
    </span>
  );
}

export type FieldStatus = "checking" | "ok" | "bad" | null;

// starea username-ului, în dreapta câmpului. key={status}: fiecare stare nouă intră cu pop. Textul de sub câmp o spune în cuvinte
export function StatusIcon({ status }: { status: FieldStatus }) {
  if (!status) return null;
  const look = status === "ok" ? "animate-pop bg-lime text-ink" : status === "bad" ? "animate-pop bg-pink text-black" : "text-ink/60";
  return (
    <span key={status} aria-hidden className={`absolute inset-y-0 right-3 my-auto flex size-7 items-center justify-center rounded-full ${look}`}>
      {status === "ok" ? <Check size={16} /> : status === "bad" ? <X size={16} /> : <Ellipsis size={20} className="animate-beat" />}
    </span>
  );
}

// „nu”-ul pe câmp: aceleași valori ca animate-shake din kru-mock.css. Cu useAnimate, nu cu key:
// un key nou ar remonta input-ul și fanul ar pierde focusul cât scrie. animate() nu vede MotionConfig, deci reduced motion e verificat aici
export function useShake(trigger: string | null) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!trigger || reduce || !scope.current) return;
    animate(scope.current, { x: [0, -6, 5, -3, 2, 0] }, slow);
  }, [trigger, reduce, animate, scope]);
  return scope;
}

// cadrul rotund al pozei, ca avatarul în care apare. Inelul punctat devine lime cât merge camera, plin după poză.
// Blițul: strat snow cu opacity-0, deci fără animație (reduced motion) nu acoperă poza
export function Viewfinder({ live, shot, children }: { live: boolean; shot: string | null; children: React.ReactNode }) {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-80">
      <span
        aria-hidden
        className={`absolute inset-0 rounded-full border-2 transition-colors duration-250 ${shot ? "border-lime" : live ? "border-dashed border-lime" : "border-dashed border-snow/30"}`}
      />
      {live && <span aria-hidden className="absolute inset-x-0 -top-1 mx-auto size-2 animate-beat rounded-full bg-pink" />}
      <div className="absolute inset-3 isolate overflow-hidden rounded-full bg-ink">
        {!live && !shot && (
          <span aria-hidden className="absolute inset-0 flex items-center justify-center text-snow/40">
            <Camera size={26} />
          </span>
        )}
        {children}
        {shot && <span key={shot} aria-hidden className="pointer-events-none absolute inset-0 animate-flash bg-snow opacity-0" />}
      </div>
    </div>
  );
}
