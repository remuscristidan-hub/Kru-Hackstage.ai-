"use client";

import { motion } from "motion/react";
import { useState } from "react";
import { CountUp } from "@/components/fan/count-up";
import { slow } from "@/components/fan/motion";

type Gain = { amount: number; key: number };

// cât a crescut scorul la ultimul poll; starea anterioară se ține în state, nu în ref (se citește în render)
function useGain(value: number) {
  const [prev, setPrev] = useState(value);
  const [gain, setGain] = useState<Gain | null>(null);
  if (value !== prev) {
    setPrev(value);
    if (value > prev) setGain({ amount: value - prev, key: (gain?.key ?? 0) + 1 });
  }
  return gain;
}

// Punctele din Battles: la prima afișare urcă de la 0, iar la fiecare clip nou cifra sare (key nou, numără de la valoarea veche)
// și un „+10” urcă și se stinge. La reduced motion „+10” nu apare deloc: fără animație ar rămâne pe ecran
export function Points({ value, className, gainClassName = "text-lime" }: { value: number; className?: string; gainClassName?: string }) {
  const gain = useGain(value);
  return (
    <span className="relative inline-flex w-fit">
      <motion.span key={gain?.key ?? 0} initial={gain ? { scale: 1.3 } : false} animate={{ scale: 1 }} transition={slow} className="inline-block">
        <CountUp value={value} from={gain ? value - gain.amount : 0} className={className} />
      </motion.span>
      {gain && (
        <span
          key={gain.key}
          aria-hidden
          className={`pointer-events-none absolute right-0 bottom-full animate-float-up text-chip font-bold tabular-nums motion-reduce:hidden ${gainClassName}`}
        >
          +{gain.amount}
        </span>
      )}
    </span>
  );
}
