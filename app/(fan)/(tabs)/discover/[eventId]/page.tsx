import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Map as MapIcon } from "lucide-react";
import { SquadSwipe } from "@/components/fan/discover";
import { outlineButton } from "@/components/fan/fan-button";
import { formatEventDate } from "@/components/fan/event-date";
import { FESTIVAL_MAP_EVENT_ID } from "@/components/fan/festival-zones";
import { createClient } from "@/lib/supabase/server";

export default async function Page({ params, searchParams }: PageProps<"/discover/[eventId]">) {
  const { eventId } = await params;
  // venit de pe hartă: „înapoi” duce tot pe hartă, nu în listă
  const back = (await searchParams).from === "map" ? "/discover?view=map" : "/discover";
  const supabase = await createClient();
  // un ID care nu e uuid dă eroare de la Postgres, deci tot 404
  const { data: e } = await supabase
    .from("events")
    .select("name, city, starts_at, kind, squads(id, name, max_members, vibe_tags, squad_members(joined_at, profiles(handle)))")
    .eq("id", eventId)
    .maybeSingle();
  if (!e) notFound();

  return (
    <>
      <header className="flex flex-col gap-2">
        <Link href={back} aria-label="Back to events" className="flex size-11 items-center justify-center rounded-full border border-pink">
          <ArrowLeft size={20} aria-hidden />
        </Link>
        <p className="text-label text-snow/70 uppercase">
          {e.name} · {e.city}
        </p>
        <h1 className="font-display text-display-sm">
          Pick your <span className="text-lime">squad</span>.
        </h1>
      </header>
      <SquadSwipe
        event={{
          name: e.name,
          kind: e.kind,
          date: formatEventDate(e.starts_at),
          squads: e.squads.map((s) => ({
            id: s.id,
            name: s.name,
            maxMembers: s.max_members,
            members: s.squad_members.length,
            // primii veniți, în ordinea în care au intrat: fața squad-ului pe card
            faces: s.squad_members
              .toSorted((a, b) => a.joined_at.localeCompare(b.joined_at))
              .map((m) => m.profiles.handle),
            tags: s.vibe_tags,
          })),
        }}
      />
      {/* fără squad: fanul filmează singur, pe clasamentul solo (contract „DROP solo”) */}
      <Link href={`/join/event/${eventId}`} className={outlineButton}>
        Film solo
      </Link>
      {eventId === FESTIVAL_MAP_EVENT_ID && (
        <Link href={`/discover/${eventId}/map`} className={outlineButton}>
          <MapIcon size={20} aria-hidden />
          Festival map
        </Link>
      )}
    </>
  );
}
