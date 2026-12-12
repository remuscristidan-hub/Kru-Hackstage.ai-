import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AccountGate } from "@/components/fan/account-gate";
import { formatEventDate } from "@/components/fan/event-date";
import { RetryButton } from "@/components/fan/retry-button";
import { TasteMatch, type MatchEvent } from "@/components/fan/taste-match";
import { createClient } from "@/lib/supabase/server";

export default async function Page() {
  const supabase = await createClient();
  const [artists, events] = await Promise.all([
    supabase.from("artists").select("id, name").order("name"),
    supabase
      .from("events")
      .select("id, name, city, starts_at, event_artists(artist_id)")
      .order("starts_at"),
  ]);

  const matchEvents: MatchEvent[] = (events.data ?? []).map((e) => ({
    id: e.id,
    name: e.name,
    city: e.city,
    date: formatEventDate(e.starts_at),
    lineup: e.event_artists.map((ea) => ea.artist_id),
  }));

  return (
    <AccountGate>
      <main className="flex flex-1 flex-col gap-4 px-6 pt-14 pb-10">
        <header className="flex flex-col gap-2">
          {/* /match e în afara tab-urilor: fără săgeata asta, singura ieșire era butonul Back al browserului */}
          <Link
            href="/discover"
            aria-label="Back to events"
            className="flex size-11 items-center justify-center rounded-full border border-pink transition-transform duration-150 ease-out active:scale-90 motion-reduce:active:scale-100"
          >
            <ArrowLeft size={20} aria-hidden />
          </Link>
          <p className="text-label text-snow/70 uppercase">Taste match</p>
          <h1 className="font-display text-display-md">
            Find your <span className="text-lime">crowd</span>.
          </h1>
        </header>
        {artists.error || events.error ? (
          <>
            <p role="alert" className="text-body font-semibold text-pink">
              Couldn&apos;t load artists. Check your connection.
            </p>
            <RetryButton />
          </>
        ) : (
          <TasteMatch artists={artists.data} events={matchEvents} />
        )}
      </main>
    </AccountGate>
  );
}
