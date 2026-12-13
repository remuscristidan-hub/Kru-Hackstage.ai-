"use client";

import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Film, Sparkles, TriangleAlert } from "lucide-react";
import { CountUp } from "@/components/fan/count-up";
import { formatEventDate } from "@/components/fan/event-date";
import { primaryButton } from "@/components/fan/fan-button";
import { POINTS_PER_CLIP, POINTS_PER_WIN } from "@/components/fan/duel";
import { enter, exit, staggerDelay } from "@/components/fan/motion";
import type { EditCredit } from "@/hooks/use-drop";

export type Clip = { id: string; createdAt: string; event: string; credit: EditCredit };

// statusul montajului pe fiecare clip (contracte.md, Ghid §1, 14:35)
const CREDIT_LABELS: Record<EditCredit, string> = {
  cutting: "Cutting…",
  used: "In the final edit",
  unused: "Edit ready",
  failed: "Edit failed",
};
// lime doar pentru clipul intrat în montaj; „failed” doar cu contur pink: pink plin e deja cardul erou (MyStats)
const CREDIT_LOOK: Record<EditCredit, string> = {
  cutting: "bg-black text-snow",
  used: "bg-lime text-ink",
  unused: "bg-black text-snow",
  failed: "border border-pink bg-black text-snow",
};

// Cardul erou al ecranului: punctele tale cresc de la 0, iar squad-ul stă dedesubt, pe negru.
// points = soldul de recompense (contracte.md §16), cu rezerva fan_points.points; null = n-a răspuns niciunul, deci doar clipurile
export function MyStats({ clips, points, squadPoints }: { clips: number; points: number | null; squadPoints: number | null }) {
  return (
    <section aria-label="Your stats" style={{ animationDelay: "150ms" }} className="flex animate-rise flex-col gap-1 rounded-card bg-pink p-5 text-black">
      <span className="text-label uppercase">Your points</span>
      <CountUp value={points ?? clips * POINTS_PER_CLIP} from={0} className="font-display text-display-xl" />
      <span className="text-body font-bold">
        {POINTS_PER_CLIP} per night you film · +{POINTS_PER_WIN} when your squad wins the night · +20 after your first clip
      </span>
      {squadPoints !== null && (
        <span className="mt-3 flex items-center justify-between gap-3 rounded-tile bg-black px-4 py-3 text-snow">
          <span className="text-label text-snow/70 uppercase">Squad points</span>
          <CountUp value={squadPoints} from={0} className="font-display text-title text-lime" />
        </span>
      )}
    </section>
  );
}

export function MyClips({ clips }: { clips: Clip[] }) {
  return (
    <section aria-labelledby="my-clips" className="flex flex-col gap-2">
      <h2 id="my-clips" className="text-label text-snow/70 uppercase">
        Your DROP clips
      </h2>
      {clips.length === 0 ? (
        <>
          <p className="text-body text-snow/70">No clips yet. Keep the DROP screen open for the next one.</p>
          <Link href="/drop" className={primaryButton}>
            Go to the DROP screen
          </Link>
        </>
      ) : (
        <ul className="flex flex-col gap-2">
          {clips.map((c, i) => (
            <li
              key={c.id}
              style={{ animationDelay: `${staggerDelay(i) * 1000}ms` }}
              className="flex animate-rise flex-col gap-2 rounded-tile bg-ink px-4 py-3"
            >
              <span className="flex items-baseline justify-between gap-3">
                <span className="truncate font-bold">{c.event}</span>
                <span className="shrink-0 font-display text-title-sm text-lime">+{POINTS_PER_CLIP}</span>
              </span>
              <span className="flex items-center justify-between gap-3">
                <span className="text-body-sm text-snow/70">{formatEventDate(c.createdAt)}</span>
                <CreditChip credit={c.credit} delayMs={staggerDelay(i) * 1000 + 250} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// chip-ul de status: la o schimbare de status, cel vechi se stinge și cel nou apare în locul lui
function CreditChip({ credit, delayMs }: { credit: EditCredit; delayMs: number }) {
  // întârzierea (după stagger-ul rândului) doar la prima apariție: un „used” venit mai târziu nu stă ascuns cât ea
  const [firstCredit] = useState(credit);
  // opacitatea și blur-ul nu le oprește MotionConfig: la reduced motion chip-ul se schimbă pe loc
  const reduce = useReducedMotion();
  const fade = reduce
    ? {}
    : {
        initial: { opacity: 0, scale: 0.9, filter: "blur(4px)" },
        animate: { opacity: 1, scale: 1, filter: "blur(0px)" },
        exit: { opacity: 0, scale: 0.9, filter: "blur(4px)", transition: exit },
        transition: enter,
      };

  return (
    <span className="relative flex shrink-0">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={credit}
          {...fade}
          // „In the final edit” se lipește ca un sticker, după ce rândul a urcat: e creditul fanului (stamp, kru-mock.css)
          style={credit === "used" && credit === firstCredit ? { animationDelay: `${delayMs}ms` } : undefined}
          className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-chip font-bold ${CREDIT_LOOK[credit]} ${credit === "used" ? "animate-stamp" : ""}`}
        >
          {credit === "cutting" && <span aria-hidden className="size-2 animate-beat rounded-full bg-lime" />}
          {credit === "used" && <Sparkles size={14} aria-hidden />}
          {credit === "unused" && <Film size={14} aria-hidden />}
          {credit === "failed" && <TriangleAlert size={14} aria-hidden />}
          {CREDIT_LABELS[credit]}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
