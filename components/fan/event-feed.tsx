"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { EventCard, type FeedEvent } from "@/components/fan/event-card";
import { primaryButton } from "@/components/fan/fan-button";

// like-urile stau doar pe telefon: nu există tabel pentru ele, deci nici numere inventate
const LIKES_KEY = "kru.likes";
const listeners = new Set<() => void>();

function useLikes() {
  const raw = useSyncExternalStore(
    (cb) => (listeners.add(cb), () => listeners.delete(cb)),
    () => localStorage.getItem(LIKES_KEY) ?? "[]",
    () => "[]",
  );
  const likes = useMemo<string[]>(() => {
    try {
      return JSON.parse(raw);
    } catch {
      return [];
    }
  }, [raw]);
  function toggle(id: string) {
    localStorage.setItem(LIKES_KEY, JSON.stringify(likes.includes(id) ? likes.filter((l) => l !== id) : [...likes, id]));
    listeners.forEach((l) => l());
  }
  return { likes, toggle };
}

export function EventFeed({ events }: { events: FeedEvent[] }) {
  const cities = [...new Set(events.map((e) => e.city))].sort((a, b) => a.localeCompare(b, "ro"));
  const [city, setCity] = useState<string | null>(null);
  const { likes, toggle } = useLikes();
  const shown = city ? events.filter((e) => e.city === city) : events;

  return (
    <>
      {/* filtrul de oraș, ca rândul de story-uri: în cerc, câte evenimente are orașul */}
      <div className="-mx-6 flex gap-4 overflow-x-auto px-6 py-1" role="group" aria-label="Filter by city">
        {[null, ...cities].map((c) => {
          const selected = c === city;
          const count = c ? events.filter((e) => e.city === c).length : events.length;
          return (
            <button
              key={c ?? "all"}
              aria-pressed={selected}
              aria-label={`${c ?? "All cities"}, ${count} events`}
              onClick={() => setCity(c)}
              className="flex w-16 shrink-0 flex-col items-center gap-1"
            >
              <span
                className={`flex size-16 items-center justify-center rounded-full font-display text-title tabular-nums ring-2 ring-offset-2 ring-offset-black ${
                  selected ? "bg-lime text-ink ring-lime" : "bg-ink text-snow ring-pink"
                }`}
              >
                {count}
              </span>
              <span className="w-full truncate text-center text-tab">{c ?? "All"}</span>
            </button>
          );
        })}
      </div>
      {shown.length === 0 && (
        <section className="flex flex-col gap-3 rounded-card border border-pink p-5">
          <p className="text-label text-snow/70 uppercase">No events</p>
          <p className="font-display text-title-sm">Nothing on the calendar here yet.</p>
          {city && (
            <button className={primaryButton} onClick={() => setCity(null)}>
              Show all cities
            </button>
          )}
        </section>
      )}
      <ul className="flex flex-col gap-10">
        {shown.map((e) => (
          <li key={e.id}>
            <EventCard event={e} liked={likes.includes(e.id)} onLike={() => toggle(e.id)} />
          </li>
        ))}
      </ul>
    </>
  );
}
