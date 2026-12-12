import Link from "next/link";
import { Sparkles } from "lucide-react";
import type { FeedEvent } from "@/components/fan/event-card";
import { EventFeed } from "@/components/fan/event-feed";
import { formatEventDate } from "@/components/fan/event-date";
import { RetryButton } from "@/components/fan/retry-button";
import { createClient } from "@/lib/supabase/server";

export default async function Page() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("events")
    .select("id, name, venue, city, starts_at, kind, featured, cover_path, squads(count), event_artists(billing, artists(id, name))")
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
    squads: e.squads[0]?.count ?? 0,
    lineup: e.event_artists.map((ea) => ({ ...ea.artists, headliner: ea.billing === 1 })),
  }));

  return (
    <>
      {/* bara de sus a unui feed: wordmark-ul și o singură acțiune */}
      <header className="flex items-center justify-between">
        <h1 className="font-display text-display-sm">
          kru<span className="text-pink">.</span>
          <span className="sr-only"> Discover events</span>
        </h1>
        <Link
          href="/match"
          aria-label="Taste match: pick your artists"
          className="flex size-11 items-center justify-center rounded-full border border-pink"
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
