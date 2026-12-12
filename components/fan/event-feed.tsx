"use client";

import { useState } from "react";
import { EventCard, type FeedEvent } from "@/components/fan/event-card";
import { primaryButton } from "@/components/fan/fan-button";

export function EventFeed({ events }: { events: FeedEvent[] }) {
  const cities = [...new Set(events.map((e) => e.city))].sort((a, b) => a.localeCompare(b, "ro"));
  const [city, setCity] = useState<string | null>(null);
  const shown = city ? events.filter((e) => e.city === city) : events;

  return (
    <>
      <div className="-mx-6 flex gap-2 overflow-x-auto px-6" role="group" aria-label="Filter by city">
        {[null, ...cities].map((c) => {
          const selected = c === city;
          return (
            <button
              key={c ?? "all"}
              aria-pressed={selected}
              onClick={() => setCity(c)}
              className={`min-h-11 shrink-0 rounded-full border border-pink px-4 text-chip ${selected ? "bg-pink text-black" : "text-snow"}`}
            >
              {c ?? "All"}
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
      <ul className="flex flex-col gap-4">
        {shown.map((e) => (
          <li key={e.id}>
            <EventCard event={e} />
          </li>
        ))}
      </ul>
    </>
  );
}
