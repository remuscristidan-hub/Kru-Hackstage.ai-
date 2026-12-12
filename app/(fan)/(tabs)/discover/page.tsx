import Link from "next/link";
import { Sparkles } from "lucide-react";
import type { FeedEvent } from "@/components/fan/event-card";
import { EventFeed } from "@/components/fan/event-feed";
import { dayAndMonth, formatEventDate } from "@/components/fan/event-date";
import { RetryButton } from "@/components/fan/retry-button";
import { createClient } from "@/lib/supabase/server";

export default async function Page() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("events")
    .select("id, name, venue, city, starts_at, kind, squads(max_members, squad_members(count)), event_artists(billing, artists(id, name))")
    .order("featured", { ascending: false })
    .order("starts_at")
    .order("billing", { referencedTable: "event_artists" });

  const events: FeedEvent[] = (data ?? []).map((e) => ({
    id: e.id,
    name: e.name,
    venue: e.venue,
    city: e.city,
    kind: e.kind,
    date: formatEventDate(e.starts_at),
    ...dayAndMonth(e.starts_at),
    squads: e.squads.length,
    spotsLeft: e.squads.reduce((sum, s) => sum + Math.max(0, s.max_members - (s.squad_members[0]?.count ?? 0)), 0),
    lineup: e.event_artists.map((ea) => ({ ...ea.artists, headliner: ea.billing === 1 })),
  }));
  const cities = new Set(events.map((e) => e.city)).size;

  return (
    <>
      <header className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <p className="text-label text-snow/70 uppercase">
            {events.length} nights · {cities} cities
          </p>
          <h1 className="font-display text-display-sm">
            Find your <span className="text-lime">squad</span> before the drop.
          </h1>
        </div>
        <Link
          href="/match"
          aria-label="Taste match: pick your artists"
          className="flex size-11 shrink-0 items-center justify-center rounded-full border border-pink"
        >
          <Sparkles size={20} aria-hidden />
        </Link>
      </header>
      {error ? (
        <>
          <p role="alert" className="text-body font-semibold text-pink">
            Couldn&apos;t load events. Check your connection.
          </p>
          <RetryButton />
        </>
      ) : (
        <EventFeed events={events} />
      )}
    </>
  );
}
