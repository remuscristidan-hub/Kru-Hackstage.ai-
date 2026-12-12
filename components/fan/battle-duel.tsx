"use client";

import { motion } from "motion/react";
import { Points } from "@/components/fan/battle-points";
import type { Duel } from "@/components/fan/duel";
import { slow } from "@/components/fan/motion";

// frânghia pornește de la egalitate și trage după ce cardul a intrat; la fiecare poll se mută din nou spre raportul nou
const pull = { ...slow, delay: 0.25 };

// Battles (07), momentul ecranului: squad-ul tău contra rivalului, ca o frânghie trasă din ambele capete.
// Barele sunt scaleX din colțul fiecăruia (transform, nu width), deci la reduced motion MotionRoot le pune direct pe loc
export function DuelCard({ duel, rank }: { duel: Duel; rank: number }) {
  const total = duel.mine.points + duel.rival.points;
  const share = total === 0 ? 0.5 : duel.mine.points / total;

  return (
    <section aria-labelledby="duel-title" className="relative flex animate-rise flex-col gap-3 rounded-card bg-ink p-5">
      {/* locul squad-ului se lipește după ce trage frânghia; key={rank}: la un loc nou se lipește din nou.
          Fără puncte nu apare: la 0 toate squad-urile sunt „pe 1” (rankOf ține egalitatea) și ar scrie TOP 1 fără niciun clip */}
      {duel.mine.points > 0 && (
        <span
          key={rank}
          style={{ animationDelay: "650ms" }}
          className="absolute -top-3 right-4 -rotate-6 animate-stamp rounded-sticker bg-lime px-3 py-1.5 text-chip font-bold text-ink tabular-nums"
        >
          <span className="sr-only">Your squad&apos;s place: </span>
          {rank === 1 ? "TOP 1" : `#${rank}`}
        </span>
      )}
      <h2 id="duel-title" className="text-label text-snow/70 uppercase">
        Squad vs squad
      </h2>
      <div className="flex items-end justify-between gap-3">
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-bold">{duel.mine.name}</span>
          <Points value={duel.mine.points} className="font-display text-display-lg text-lime" />
        </div>
        <span className="pb-3 text-label text-snow/70 uppercase">vs</span>
        <div className="flex min-w-0 flex-col items-end">
          <span className="truncate font-bold">{duel.rival.name}</span>
          {/* rivalul se poate schimba între două poll-uri: key pe squad, altfel diferența dintre doi rivali ar apărea ca „+N” */}
          <Points key={duel.rival.squadId} value={duel.rival.points} className="font-display text-display-lg" gainClassName="text-pink" />
        </div>
      </div>
      <div aria-hidden className="relative h-3 overflow-hidden rounded-full bg-black">
        <motion.div initial={{ scaleX: 0.5 }} animate={{ scaleX: share }} transition={pull} className="absolute inset-0 origin-left bg-lime" />
        <motion.div initial={{ scaleX: 0.5 }} animate={{ scaleX: 1 - share }} transition={pull} className="absolute inset-0 origin-right bg-pink" />
      </div>
      {/* live region stabilă, rândul din ea se schimbă: un nod nou cu aria-live nu e anunțat de toate cititoarele */}
      <p className="text-body-lg" aria-live="polite">
        <span key={duel.line} className="animate-fade-in">
          {duel.line}
        </span>
      </p>
    </section>
  );
}
