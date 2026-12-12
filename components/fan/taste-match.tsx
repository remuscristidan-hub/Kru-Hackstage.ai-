"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, Plus } from "lucide-react";
import { CountUp } from "@/components/fan/count-up";
import { primaryButton } from "@/components/fan/fan-button";
import { enter, exit, slow, staggerDelay } from "@/components/fan/motion";

export type MatchArtist = { id: string; name: string };
export type MatchEvent = { id: string; name: string; city: string; date: string; lineup: string[] };

// Match (01) fără Spotify real (mvp-si-demo.md): fanul își alege artiștii, iar potrivirea vine din line-up-urile din DB
const KEY = "kru.artists";
const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => (listeners.add(cb), () => listeners.delete(cb));
const read = () => localStorage.getItem(KEY) ?? "[]";

function save(ids: string[]) {
  // în navigarea privată din Safari setItem poate arunca: alegerea rămâne doar până la reload
  try {
    localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {}
  listeners.forEach((cb) => cb());
}

// un localStorage stricat nu are voie să dărâme ecranul
function parsePicked(raw: string): string[] {
  try {
    const ids: unknown = JSON.parse(raw);
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

// taste match = câți dintre artiștii aleși cântă la eveniment, din câți ai ales
export const matchPercent = (picked: string[], lineup: string[]) =>
  picked.length ? Math.round((picked.filter((id) => lineup.includes(id)).length / picked.length) * 100) : 0;

export function TasteMatch({ artists, events }: { artists: MatchArtist[]; events: MatchEvent[] }) {
  const raw = useSyncExternalStore(subscribe, read, () => "[]");
  const picked = parsePicked(raw);
  // la prima vedere rândurile intră pe rând; după prima alegere, un rând nou apare imediat, fără să aștepte
  const [touched, setTouched] = useState(false);
  const reduce = useReducedMotion();
  const toggle = (id: string) => {
    setTouched(true);
    save(picked.includes(id) ? picked.filter((p) => p !== id) : [...picked, id]);
  };

  const ranked = events
    .map((e) => ({ ...e, match: matchPercent(picked, e.lineup) }))
    .filter((e) => e.match > 0)
    .sort((a, b) => b.match - a.match);
  const [top, ...rest] = ranked;

  return (
    <>
      <section aria-labelledby="artists-title" className="flex flex-col gap-3">
        <h2 id="artists-title" className="text-label text-snow/70 uppercase">
          Artists you love
        </h2>
        <ul className="flex flex-wrap gap-2">
          {artists.map((a) => {
            const on = picked.includes(a.id);
            return (
              <li key={a.id}>
                {/* conturul rămâne și pe chip-ul ales (lime), iar + și ✓ au aceeași mărime: la tap rândurile nu se reașază */}
                <button
                  onClick={() => toggle(a.id)}
                  aria-pressed={on}
                  className={`flex min-h-11 items-center gap-1.5 rounded-full border py-2 pr-4 pl-3 text-chip font-semibold transition duration-150 ease-out active:scale-97 motion-reduce:active:scale-100 ${on ? "border-lime bg-lime text-ink" : "border-pink"}`}
                >
                  {on ? <Check key="on" size={16} aria-hidden className="animate-pop" /> : <Plus key="off" size={16} aria-hidden className="text-snow/70" />}
                  {a.name}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="matches-title" aria-live="polite" className="relative flex flex-col gap-3">
        <h2 id="matches-title" className="text-label text-snow/70 uppercase">
          Your taste match
        </h2>
        {picked.length === 0 ? (
          <p className="text-body text-snow/70">Pick at least one artist to see where your crowd is going.</p>
        ) : ranked.length === 0 ? (
          <p className="text-body text-snow/70">None of your artists play an upcoming event yet.</p>
        ) : (
          <>
            {/* cardul erou: seara cu cea mai mare potrivire. O seară nouă pe primul loc vine din teanc;
                aceeași seară cu alt procent doar numără până la el, iar stickerul se lipește din nou.
                popLayout, nu wait: vechiul erou pleacă în timp ce lista se schimbă, deci nu apare de două ori */}
            <AnimatePresence mode="popLayout">
              <motion.div
                key={top.id}
                initial={reduce ? false : { opacity: 0, y: 24, rotate: -4 }}
                animate={{ opacity: 1, y: 0, rotate: 0 }}
                exit={reduce ? undefined : { opacity: 0, scale: 0.96, transition: exit }}
                transition={slow}
              >
                <Link
                  href={`/discover/${top.id}`}
                  // text-black, nu ink: pe pink, ink are 4,2:1, sub pragul pentru textul mic
                  className="flex flex-col gap-2 rounded-card bg-pink p-5 text-black transition-transform duration-150 ease-out active:scale-97 motion-reduce:active:scale-100"
                >
                  {/* stickerul stă pe rândul lui, nu peste cifre: „100%” la 96 px umple aproape tot cardul la 360 px */}
                  <span className="flex items-start justify-between gap-2">
                    <span className="min-w-0 pt-1 text-label uppercase">
                      {top.date} · {top.city}
                    </span>
                    {/* key = procentul: la fiecare schimbare stickerul se lipește din nou, după ce cifrele aproape au urcat */}
                    <span
                      key={top.match}
                      style={{ animationDelay: "250ms" }}
                      className="shrink-0 -rotate-6 animate-stamp rounded-sticker bg-lime px-3 py-1.5 text-chip font-bold text-ink"
                    >
                      TOP MATCH
                    </span>
                  </span>
                  <span aria-hidden className="font-display text-display-xl">
                    <CountUp value={top.match} from={0} />
                    <span className="text-display-md">%</span>
                  </span>
                  <span className="sr-only">{top.match}% match</span>
                  <span className="font-display text-title">{top.name}</span>
                </Link>
              </motion.div>
            </AnimatePresence>

            {rest.length > 0 && (
              // la o alegere nouă rândurile alunecă la locul nou (layout), cele care pleacă se micșorează
              <ul className="relative flex flex-col gap-2">
                <AnimatePresence mode="popLayout">
                  {rest.map((e, i) => (
                    <motion.li
                      key={e.id}
                      layout="position"
                      initial={reduce ? false : { opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0, transition: { ...enter, delay: touched ? 0 : 0.15 + staggerDelay(i) } }}
                      exit={reduce ? undefined : { opacity: 0, scale: 0.96, transition: exit }}
                      transition={enter}
                    >
                      <Link
                        href={`/discover/${e.id}`}
                        className="flex min-h-14 items-center justify-between gap-3 rounded-tile bg-ink px-4 py-2 transition-transform duration-150 ease-out active:scale-97 motion-reduce:active:scale-100"
                      >
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate font-bold">{e.name}</span>
                          <span className="text-body-sm text-snow/70">
                            {e.date} · {e.city}
                          </span>
                        </span>
                        {/* cifrele urcă de la valoarea de pe ecran la cea nouă; cititorul de ecran primește doar procentul final */}
                        <span className="shrink-0 -rotate-4 rounded-sticker bg-lime px-3 py-1.5 text-chip font-bold text-ink">
                          <span aria-hidden>
                            <CountUp value={e.match} from={0} />% MATCH
                          </span>
                          <span className="sr-only">{e.match}% match</span>
                        </span>
                      </Link>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            )}
          </>
        )}
      </section>

      <Link href="/discover" className={primaryButton}>
        Find your squad
      </Link>
    </>
  );
}
