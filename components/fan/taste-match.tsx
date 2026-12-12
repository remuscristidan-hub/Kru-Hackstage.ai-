"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { primaryButton } from "@/components/fan/fan-button";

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
  const toggle = (id: string) => save(picked.includes(id) ? picked.filter((p) => p !== id) : [...picked, id]);

  const ranked = events
    .map((e) => ({ ...e, match: matchPercent(picked, e.lineup) }))
    .filter((e) => e.match > 0)
    .sort((a, b) => b.match - a.match);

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
                <button
                  onClick={() => toggle(a.id)}
                  aria-pressed={on}
                  className={`min-h-11 rounded-full px-4 py-2 text-chip font-semibold ${on ? "bg-lime text-ink" : "border border-pink"}`}
                >
                  {a.name}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="matches-title" aria-live="polite" className="flex flex-col gap-2">
        <h2 id="matches-title" className="text-label text-snow/70 uppercase">
          Your taste match
        </h2>
        {picked.length === 0 ? (
          <p className="text-body text-snow/70">Pick at least one artist to see where your crowd is going.</p>
        ) : ranked.length === 0 ? (
          <p className="text-body text-snow/70">None of your artists play an upcoming event yet.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {ranked.map((e) => (
              <li key={e.id}>
                <Link
                  href={`/discover/${e.id}`}
                  className="flex min-h-14 items-center justify-between gap-3 rounded-tile border border-pink px-4 py-2"
                >
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-bold">{e.name}</span>
                    <span className="text-body-sm text-snow/70">
                      {e.date} · {e.city}
                    </span>
                  </span>
                  <span className="shrink-0 -rotate-4 rounded-sticker bg-lime px-3 py-1.5 text-chip font-bold text-ink">
                    {e.match}% MATCH
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Link
        href="/discover"
        className={primaryButton}
      >
        Find your squad
      </Link>
    </>
  );
}
