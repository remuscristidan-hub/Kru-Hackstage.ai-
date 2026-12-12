"use client";

import { useState } from "react";
import { EventCard, type FeedEvent } from "@/components/fan/event-card";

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
              className={`shrink-0 rounded-full border border-pink px-3.5 py-2 text-chip ${selected ? "bg-pink text-ink" : "text-snow"}`}
            >
              {c ?? "All"}
            </button>
          );
        })}
      </div>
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
