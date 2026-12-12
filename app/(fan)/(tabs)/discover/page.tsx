import Link from "next/link";
import type { FeedEvent } from "@/components/fan/event-card";
import { EventFeed } from "@/components/fan/event-feed";
import { formatEventDate } from "@/components/fan/event-date";
import { RetryButton } from "@/components/fan/retry-button";
import { createClient } from "@/lib/supabase/server";

export default async function Page() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("events")
    .select("id, name, venue, city, starts_at, kind, featured, cover_path, event_artists(billing, artists(id, name))")
    .order("featured", { ascending: false })
    .order("starts_at")
    .order("billing", { referencedTable: "event_artists" });

  const events: FeedEvent[] = (data ?? []).map((e) => ({
    id: e.id,
    name: e.name,
    venue: e.venue,
    city: e.city,
    kind: e.kind,
    featured: e.featured,
    date: formatEventDate(e.starts_at),
    coverPath: e.cover_path,
    lineup: e.event_artists.map((ea) => ({ ...ea.artists, headliner: ea.billing === 1 })),
  }));

  return (
    <>
      <header className="flex flex-col gap-2">
        <p className="text-label text-snow/70 uppercase">{error ? "Events" : `${events.length} events`}</p>
        <h1 className="font-display text-display-sm">
          Find your <span className="text-lime">squad</span> before the drop.
        </h1>
        <Link href="/match" className="inline-flex min-h-11 items-center self-start rounded-full border border-pink px-4 text-chip">
          Taste match: pick your artists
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
