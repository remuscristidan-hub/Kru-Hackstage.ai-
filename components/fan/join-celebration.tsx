"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "motion/react";
import { primaryButton } from "@/components/fan/fan-button";

const delay = (ms: number) => ({ animationDelay: `${ms}ms` });
// confetti din culorile aplicației; formele: hârtie lungă, buline și panglici
const COLORS = ["bg-lime", "bg-pink", "bg-snow"];
const SHAPES = ["h-3 w-1.5", "size-2 rounded-full", "h-1.5 w-4", "h-2.5 w-2.5"];
// cât stă ecranul dacă fanul nu apasă: destul cât să cadă confetti-ul, nu cât să-l țină pe loc
const HOLD_MS = 2800;

type Burst = { x: number; y: number; angle: number; spread: number; power: number; count: number; delay: number };

// Bucăți de confetti cu Web Animations API: doar transform și opacity (compositor, nu blochează pagina).
// Traiectoria: viteză inițială cu frânare (aerul) + gravitație + o legănare laterală, ca hârtia care cade
function fire(layer: HTMLElement, burst: Burst) {
  const { height } = layer.getBoundingClientRect();
  for (let i = 0; i < burst.count; i++) {
    const piece = document.createElement("span");
    piece.className = `absolute top-0 left-0 ${COLORS[i % COLORS.length]} ${SHAPES[(i * 7) % SHAPES.length]}`;
    layer.appendChild(piece);
    const angle = burst.angle + (Math.random() - 0.5) * burst.spread;
    const speed = burst.power * height * (0.65 + Math.random() * 0.55);
    const [vx, vy] = [Math.cos(angle) * speed, Math.sin(angle) * speed];
    const spin = (Math.random() - 0.5) * 1440;
    const flip = 360 + Math.random() * 720;
    const sway = 12 + Math.random() * 28;
    const phase = Math.random() * Math.PI * 2;
    const life = 1.7 + Math.random() * 0.9;
    const frames: Keyframe[] = [];
    const steps = 16;
    for (let k = 0; k <= steps; k++) {
      const t = (k / steps) * life;
      const drag = (1 - Math.exp(-2.2 * t)) / 2.2;
      const x = burst.x + vx * drag + Math.sin(t * 5 + phase) * sway * Math.min(1, t);
      const y = burst.y + vy * drag + 0.32 * height * t * t;
      frames.push({
        transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${(spin * t).toFixed(0)}deg) rotateX(${(flip * t).toFixed(0)}deg)`,
        opacity: k < steps - 4 ? 1 : (steps - k) / 4,
      });
    }
    const anim = piece.animate(frames, { duration: life * 1000, delay: burst.delay, easing: "linear", fill: "both" });
    anim.finished.then(() => piece.remove()).catch(() => piece.remove());
  }
}

// Momentul în care fanul intră în squad (sau filmează solo): numele se lipește ca o ștampilă, două unde pleacă
// din spatele lui, iar confetti-ul vine din două tunuri de jos și dintr-o explozie din nume. Apoi /drop (onDone).
// La reduced motion: doar textul, fără confetti (animațiile CSS le oprește kru-mock.css)
export function JoinCelebration({ squadName, onDone }: { squadName: string | null; onDone: () => void }) {
  const layer = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  // onDone o singură dată: tap-ul, butonul și timpul pot veni aproape deodată
  const done = useRef(false);
  const finish = useRef(onDone);
  useEffect(() => {
    finish.current = onDone;
  }, [onDone]);
  const leave = () => {
    if (done.current) return;
    done.current = true;
    finish.current();
  };

  useEffect(() => {
    // un „bzz” scurt pe Android (iPhone-ul îl ignoră); browserul îl permite doar după un tap, iar fanul tocmai a apăsat „Join”
    if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.([14, 60, 28]);
    const el = layer.current;
    if (el && !reduce) {
      const { width, height } = el.getBoundingClientRect();
      const box = title.current?.getBoundingClientRect();
      const center = box ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : { x: width / 2, y: height / 2 };
      // tunurile: din colțurile de jos, spre interior și în sus
      fire(el, { x: 0, y: height, angle: -Math.PI * 0.36, spread: 0.5, power: 1.9, count: 34, delay: 120 });
      fire(el, { x: width, y: height, angle: -Math.PI * 0.64, spread: 0.5, power: 1.9, count: 34, delay: 120 });
      // explozia din nume, când se lipește ștampila
      fire(el, { ...center, angle: -Math.PI / 2, spread: Math.PI * 2, power: 0.9, count: 26, delay: 260 });
    }
    const timer = setTimeout(() => {
      if (done.current) return;
      done.current = true;
      finish.current();
    }, HOLD_MS);
    return () => clearTimeout(timer);
  }, [reduce]);

  return (
    <div
      role="status"
      aria-live="assertive"
      onClick={leave}
      className="fixed inset-0 z-50 mx-auto flex w-full max-w-140 animate-fade-in flex-col items-center justify-center gap-4 overflow-hidden bg-black px-6 text-center text-snow"
    >
      {/* undele pleacă din spatele numelui; pink după lime, ca la DROP */}
      <span aria-hidden className="absolute size-44 animate-ripple rounded-full border-2 border-lime" style={delay(150)} />
      <span aria-hidden className="absolute size-44 animate-ripple rounded-full border-2 border-pink" style={delay(400)} />

      <span className="relative animate-rise text-label text-lime uppercase" style={delay(80)}>
        You&apos;re in
      </span>
      <span
        ref={title}
        className="relative max-w-full animate-stamp font-display text-display-md break-words text-balance uppercase"
        style={delay(150)}
      >
        {squadName ?? "Solo"}
      </span>
      <span className="relative -rotate-6 animate-stamp rounded-sticker bg-lime px-3 py-1.5 text-chip font-bold text-ink" style={delay(420)}>
        {squadName ? "Welcome to the crew" : "Solo mode on"}
      </span>
      <span className="relative animate-rise text-body text-snow/70" style={delay(520)}>
        {squadName ? "Your squad films the next DROP together." : "You film the next DROP on your own."}
      </span>

      <div ref={layer} aria-hidden className="pointer-events-none absolute inset-0 perspective-normal" />

      <button type="button" autoFocus onClick={leave} className={`${primaryButton} relative mt-4 animate-rise`} style={delay(650)}>
        Let&apos;s go
      </button>
    </div>
  );
}
