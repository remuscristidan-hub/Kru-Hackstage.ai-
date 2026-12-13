import Link from "next/link";
import { notFound } from "next/navigation";
import { ViewTransition } from "react";
import { ArrowLeft, Map as MapIcon, Plus } from "lucide-react";
import { SquadSwipe } from "@/components/fan/discover";
import { outlineButton } from "@/components/fan/fan-button";
import { dayAndMonth, formatEventDate, isAhead, kindLabel } from "@/components/fan/event-date";
import { FESTIVAL_MAP_EVENT_ID } from "@/components/fan/festival-zones";
import { NibiruGallery } from "@/components/fan/nibiru-gallery";
import { AI_CREDIT, AiChip } from "@/components/fan/ai-chip";
import { eventMorphName, NAV_SLIDE } from "@/components/fan/motion";
import { createClient } from "@/lib/supabase/server";

export default async function Page({ params, searchParams }: PageProps<"/discover/[eventId]">) {
  const { eventId } = await params;
  // venit de pe hartă: „înapoi” duce tot pe hartă, nu în listă
  const back = (await searchParams).from === "map" ? "/discover?view=map" : "/discover";
  const supabase = await createClient();
  // un ID care nu e uuid dă eroare de la Postgres, deci tot 404
  const { data: e } = await supabase
    .from("events")
    .select(
      "name, venue, city, starts_at, ends_at, kind, featured, cover_path, cover_credit, blurb, squads(id, name, max_members, vibe_tags, squad_members(joined_at, profiles(handle))), event_artists(billing, artists(id, name, handle))",
    )
    .eq("id", eventId)
    .order("billing", { referencedTable: "event_artists" })
    .maybeSingle();
  if (!e) notFound();

  const { day, month } = dayAndMonth(e.starts_at);
  const cover = e.cover_path && e.cover_credit ? { path: e.cover_path, credit: e.cover_credit } : null;

  return (
    // Discover ↔ seara: pagina alunecă, iar fața serii e aceeași țiglă din grilă (kru-mock.css)
    <ViewTransition enter={NAV_SLIDE} exit={NAV_SLIDE} default="none">
      <div className="flex flex-col gap-4">
        <header className="flex flex-col gap-4">
          {/* prefetch întreg: la întoarcere, grila e gata și fața se poate transforma înapoi în țiglă */}
          <Link
            href={back}
            prefetch
            transitionTypes={["nav-back"]}
            aria-label="Back to events"
            className="flex size-11 items-center justify-center rounded-full border border-snow/20 transition-transform duration-150 active:scale-90"
          >
            <ArrowLeft size={20} aria-hidden />
          </Link>
          <div className="flex items-center gap-4">
            <ViewTransition name={eventMorphName(eventId)} share="morph" default="none">
              {cover ? (
                <span className="relative shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element -- imagine din public/, ca în grilă */}
                  <img src={cover.path} alt="" className="aspect-4/5 w-22 rounded-tile object-cover" />
                  {cover.credit === AI_CREDIT && <AiChip className="absolute bottom-2 left-2" />}
                </span>
              ) : (
                <div
                  aria-hidden
                  className={`flex aspect-4/5 w-22 shrink-0 flex-col justify-end rounded-tile p-3 ${e.featured ? "bg-ink" : "border border-snow/20 bg-black"}`}
                >
                  <span className={`font-display text-display-sm tabular-nums ${e.featured ? "text-lime" : "text-pink"}`}>{day}</span>
                  <span className="text-label uppercase">{month}</span>
                </div>
              )}
            </ViewTransition>
            <div className="flex min-w-0 flex-col gap-1">
              <p className="text-label text-snow/70 uppercase">
                {formatEventDate(e.starts_at)} · {kindLabel(e.kind)}
              </p>
              <p className="font-display text-title-sm">{e.name}</p>
              <p className="text-body-sm text-snow/70">
                {e.venue}, {e.city}
              </p>
              {/* descrierea scurtă a serii, în locul creditului afișului */}
              {e.blurb && <p className="text-body-sm text-snow/70">{e.blurb}</p>}
            </div>
          </div>
          {/* line-up-ul, în ordinea de pe afiș: fiecare artist duce la pagina lui (contracte.md, „Artiștii cu cont”) */}
          {e.event_artists.length > 0 && (
            <ul role="list" aria-label="Line-up" className="flex flex-wrap gap-2">
              {e.event_artists.map((ea) => (
                <li key={ea.artists.id}>
                  <Link
                    href={`/a/${ea.artists.handle}`}
                    className={`flex min-h-11 items-center rounded-full px-4 text-chip font-bold transition-transform duration-150 active:scale-97 ${ea.billing === 1 ? "bg-lime text-ink" : "border border-snow/20"}`}
                  >
                    {ea.artists.name}
                  </Link>
                </li>
              ))}
            </ul>
          )}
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
              faces: s.squad_members.toSorted((a, b) => a.joined_at.localeCompare(b.joined_at)).map((m) => m.profiles.handle),
              tags: s.vibe_tags,
            })),
          }}
        />
        {/* niciun squad pe gustul lui: și-l face singur (POST /api/squads), doar cât seara n-a trecut */}
        {isAhead(e.ends_at) && (
          <Link href={`/discover/${eventId}/squad/new`} className={outlineButton}>
            <Plus size={20} aria-hidden />
            Create a squad
          </Link>
        )}
        {/* fără squad: fanul filmează singur, pe clasamentul solo (contract „DROP solo”) */}
        <Link href={`/join/event/${eventId}`} className={outlineButton}>
          Film solo
        </Link>
        {eventId === FESTIVAL_MAP_EVENT_ID && (
          <>
            {/* locația are randările lui Dan (nibiru/renders); harta 3D e din același set */}
            <NibiruGallery venue={e.venue} />
            <Link href={`/discover/${eventId}/map`} className={outlineButton}>
              <MapIcon size={20} aria-hidden />
              Festival map
            </Link>
          </>
        )}
      </div>
    </ViewTransition>
  );
}
