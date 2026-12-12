"use client";

import { useState } from "react";
import { EventRow, EventTicket, type FeedEvent } from "@/components/fan/event-card";

// Discover: serile cu squad-uri sunt bilete (afișul de line-up + cotorul spre squad-uri),
// celelalte un program compact. Filtrul de oraș e scos din date (contracte.md, Ghid §3)
export function EventFeed({ events }: { events: FeedEvent[] }) {
  const cities = [...new Set(events.map((e) => e.city))].sort((a, b) => a.localeCompare(b, "ro"));
  const [city, setCity] = useState<string | null>(null);
  const shown = city ? events.filter((e) => e.city === city) : events;
  const forming = shown.filter((e) => e.squads > 0);
  const later = shown.filter((e) => e.squads === 0);

  if (events.length === 0) {
    return <p className="font-display text-title-sm">Nothing on the calendar yet.</p>;
  }

  return (
    <>
      <div className="-mx-6 flex gap-2 overflow-x-auto px-6 py-1" role="group" aria-label="Filter by city">
        {[null, ...cities].map((c) => (
          <button
            key={c ?? "all"}
            aria-pressed={c === city}
            onClick={() => setCity(c)}
            className={`flex min-h-11 shrink-0 items-center rounded-full px-4 text-chip ${
              c === city ? "bg-lime text-ink" : "border border-pink"
            }`}
          >
            {c ?? "All cities"}
          </button>
        ))}
      </div>

      {forming.length > 0 && (
        <section aria-labelledby="squads-forming" className="flex flex-col gap-3">
          <h2 id="squads-forming" className="text-label text-snow/70 uppercase">
            Squads forming
          </h2>
          <ul className="flex flex-col gap-4">
            {forming.map((e, i) => (
              <li key={e.id}>
                {/* un singur card erou pe ecran: cel mai apropiat */}
                <EventTicket event={e} hero={i === 0} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {later.length > 0 && (
        <section aria-labelledby="more-nights" className="flex flex-col gap-1">
          <h2 id="more-nights" className="text-label text-snow/70 uppercase">
            More nights · no squads yet
          </h2>
          <ul className="flex flex-col divide-y divide-snow/12">
            {later.map((e) => (
              <li key={e.id}>
                <EventRow event={e} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
