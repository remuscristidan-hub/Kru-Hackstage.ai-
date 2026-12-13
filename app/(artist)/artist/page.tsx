import Link from "next/link";
import { Plus } from "lucide-react";
import { DropDashboard } from "@/components/artist/drop-dashboard";
import { SignOutButton } from "@/components/artist/artist-bar";
import { primaryButton } from "@/components/fan/fan-button";
import { formatEventDate, isAhead } from "@/components/fan/event-date";
import { MotionRoot } from "@/components/fan/motion-root";
import { sessionArtist } from "@/lib/db/artist-auth";
import { DEMO_ARTIST_ID, DEMO_EVENT_ID } from "@/lib/db/demo";
import { createClient } from "@/lib/supabase/server";

// Ghid §2 și §4: numele artistului și al evenimentului vin doar din DB, după ID; în cod nu stă niciun nume.
// Cu un cont de artist (contracte.md, „Artiștii cu cont”), dashboard-ul e al lui: serile unde e headliner, DROP doar pe ele.
// Fără cont de artist rămâne dashboard-ul demo (artistul demo pe evenimentul demo), pentru juriu, cu PIN-ul comun.
export default async function Page({ searchParams }: PageProps<"/artist">) {
  const supabase = await createClient();
  const me = await sessionArtist();

  if (!me) {
    const [{ data: artist }, { data: event }] = await Promise.all([
      supabase.from("artists").select("name").eq("id", DEMO_ARTIST_ID).maybeSingle(),
      supabase.from("events").select("name, city").eq("id", DEMO_EVENT_ID).maybeSingle(),
    ]);
    // MotionRoot: layout-ul artistului nu are MotionConfig, deci reduced motion pentru motion/react se pune aici, ca la fan
    return (
      <MotionRoot>
        <DropDashboard
          eventId={DEMO_EVENT_ID}
          artistName={artist?.name ?? "Artist"}
          eventLabel={event ? `${event.name} · ${event.city}` : null}
        />
      </MotionRoot>
    );
  }

  const [{ data: artist }, { data: lineup }] = await Promise.all([
    supabase.from("artists").select("name, handle").eq("id", me.artistId).maybeSingle(),
    supabase.from("event_artists").select("events(id, name, city, starts_at, ends_at)").eq("artist_id", me.artistId).eq("billing", 1),
  ]);
  const nights = (lineup ?? [])
    .flatMap((row) => (row.events ? [row.events] : []))
    .toSorted((a, b) => a.starts_at.localeCompare(b.starts_at));
  const wanted = (await searchParams).event;
  // seara cerută în URL, altfel următoarea (sau cea în curs), altfel ultima trecută
  const current = nights.find((n) => n.id === wanted) ?? nights.find((n) => isAhead(n.ends_at)) ?? nights.at(-1) ?? null;
  const name = artist?.name ?? "Artist";

  if (!current) {
    return (
      <main className="relative flex flex-1 flex-col items-center justify-center gap-6 px-10 py-7 text-center">
        <div className="absolute top-7 right-10">
          <SignOutButton />
        </div>
        <p className="text-label text-snow/70 uppercase">{name}</p>
        <h1 className="font-display text-display-sm">Put your first night on kru.</h1>
        <p className="max-w-md text-body-lg text-snow/70">
          Fans find it in Discover, make their squads and film the DROP with you.
        </p>
        <Link href="/artist/nights/new" className={`${primaryButton} max-w-sm`}>
          <Plus size={20} aria-hidden />
          New night
        </Link>
        {artist && (
          <Link href={`/a/${artist.handle}`} className="text-body font-semibold text-lime underline-offset-4 hover:underline">
            See your artist page
          </Link>
        )}
      </main>
    );
  }

  return (
    <MotionRoot>
      {/* key: altă seară = alt canal, alt leaderboard, alt drop de reluat */}
      <DropDashboard
        key={current.id}
        eventId={current.id}
        artistName={name}
        eventLabel={`${current.name} · ${current.city}`}
        account={{
          handle: artist?.handle ?? "",
          nights: nights.map((n) => ({ id: n.id, label: `${n.name} · ${n.city} · ${formatEventDate(n.starts_at)}` })),
        }}
      />
    </MotionRoot>
  );
}
