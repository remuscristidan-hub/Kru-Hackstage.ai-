"use client";

import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { useEffect } from "react";
import { slow } from "./motion";

// Scorurile și contoarele (puncte, clipuri, fani): cifrele urcă de la valoarea de pe ecran la cea nouă.
// Primul render scrie `from` (sau direct valoarea), deci serverul și hidratarea văd același text.
// Valoarea e un MotionValue randat ca text: React nu rescrie nodul la fiecare cadru. tabular-nums ține lățimea fixă.
export function CountUp({ value, from, className }: { value: number; from?: number; className?: string }) {
  const count = useMotionValue(from ?? value);
  const rounded = useTransform(count, (v) => Math.round(v));
  // animate() pe un MotionValue nu vede MotionConfig, deci reduced motion se verifică aici
  const reduce = useReducedMotion();

  useEffect(() => {
    if (reduce) {
      count.set(value);
      return;
    }
    const controls = animate(count, value, slow);
    return () => controls.stop();
  }, [count, value, reduce]);

  return <motion.span className={className ? `tabular-nums ${className}` : "tabular-nums"}>{rounded}</motion.span>;
}
