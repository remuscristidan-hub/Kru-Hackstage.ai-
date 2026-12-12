"use client";

import Link from "next/link";
import { useState } from "react";
import { LayoutGrid, Map as MapIcon, Play, Search, Sparkles, Users } from "lucide-react";
import type { FeedEvent } from "@/components/fan/event-card";
import { outlineButton } from "@/components/fan/fan-button";
import { MiniMap, RomaniaMap } from "@/components/fan/romania-map";

// montajul public al ultimului DROP gata (drop_edits.video_path), sau null dacă nu e niciunul
export type LastDrop = { eventName: string; url: string } | null;

const KINDS = ["festival", "club", "concert"];
// „bucuresti” găsește „București”: fără diacritice și fără litere mari
const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const shortDate = (e: FeedEvent) => `${e.day} ${e.month}`;

// Discover ca grila de Explore (Figma, „Discover · feed”, C): căutare, filtre, mozaic cu prima seară featured mare,
// harta României ca țiglă și montajul ultimului DROP
export function Explore({ events, lastDrop, map }: { events: FeedEvent[]; lastDrop: LastDrop; map: boolean }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<string | null>(null);
  const cities = [...new Set(events.map((e) => e.city))].sort((a, b) => a.localeCompare(b, "ro"));
  const q = fold(query.trim());
  const shown = events.filter(
    (e) =>
      (!filter || e.kind === filter || e.city === filter) &&
      (!q || fold([e.name, e.venue, e.city, ...e.lineup.map((a) => a.name), ...e.squadNames].join(" ")).includes(q)),
  );

  return (
    <>
      <h1 className="sr-only">Discover</h1>
      <div className="flex items-center gap-2">
        <label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-input bg-ink px-4 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-pink">
          <Search size={20} aria-hidden className="shrink-0 text-snow/70" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Events, artists, squads"
            aria-label="Search events, artists and squads"
            className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-snow/70"
          />
        </label>
        <Link
          href={map ? "/discover" : "/discover?view=map"}
          aria-label={map ? "Back to the grid" : "Map"}
          className={`flex size-11 shrink-0 items-center justify-center rounded-full ${map ? "bg-lime text-ink" : "border border-pink"}`}
        >
          {map ? <LayoutGrid size={20} aria-hidden /> : <MapIcon size={20} aria-hidden />}
        </Link>
        <Link
          href="/match"
          aria-label="Taste match: pick your artists"
          className="flex size-11 shrink-0 items-center justify-center rounded-full border border-pink"
        >
          <Sparkles size={20} aria-hidden />
        </Link>
      </div>

      <div className="-mx-6 flex gap-2 overflow-x-auto px-6" role="group" aria-label="Filter">
        {[null, ...KINDS, ...cities].map((f) => (
          <button
            key={f ?? "all"}
            aria-pressed={f === filter}
            onClick={() => setFilter(f)}
            className={`flex min-h-11 shrink-0 items-center rounded-full px-4 text-chip ${f === filter ? "bg-lime text-ink" : "border border-pink"}`}
          >
            {f === null ? "All" : KINDS.includes(f) ? f[0].toUpperCase() + f.slice(1) : f}
          </button>
        ))}
      </div>

      {events.length === 0 ? (
        <p className="font-display text-title-sm">Nothing on the calendar yet.</p>
      ) : shown.length === 0 ? (
        <div className="flex flex-col items-start gap-4">
          <p className="font-display text-title-sm">No nights match.</p>
          <button onClick={() => (setQuery(""), setFilter(null))} className={outlineButton}>
            Show all nights
          </button>
        </div>
      ) : map ? (
        <RomaniaMap events={shown} />
      ) : (
        // cu un filtru, doar serile găsite: montajul și harta mică rămân pe grila întreagă
        <Grid events={shown} lastDrop={filter || q ? null : lastDrop} withMap={!filter && !q} />
      )}
    </>
  );
}

function Grid({ events, lastDrop, withMap }: { events: FeedEvent[]; lastDrop: LastDrop; withMap: boolean }) {
  // featured vin primele (page.tsx), deci prima seară e și cea mai importantă; doar ea e țigla mare, roz
  const [first, ...rest] = events;
  let featuredSeen = 0;
  let otherSeen = 0;
  const tiles = rest.map((e) => (
    <Tile key={e.id} event={e} look={e.featured ? (featuredSeen++ === 1 ? "lime" : "ink") : otherSeen++ % 2 ? "black" : "ink"} />
  ));
  // ordinea din mock-up: montajul în mijlocul rândului de sub țigla mare, harta după el, în dreapta
  if (lastDrop) tiles.splice(3, 0, <DropTile key="drop" drop={lastDrop} />);
  if (withMap) tiles.splice(5, 0, <MapTile key="map" events={events} />);

  return (
    <ul role="list" className="-mx-6 grid grid-flow-dense grid-cols-3 gap-1" aria-label="Nights">
      <li className="col-span-2 row-span-2">{first.featured ? <HeroTile event={first} /> : <Tile event={first} look="ink" />}</li>
      {tiles.map((t) => (
        <li key={t.key} className={t.key === "map" ? "col-span-2 col-start-2 row-span-2" : undefined}>
          {t}
        </li>
      ))}
    </ul>
  );
}

const LOOKS = {
  ink: { box: "bg-ink text-snow", date: "text-lime", muted: "text-snow/70" },
  black: { box: "border border-snow/20 bg-black text-snow", date: "text-pink", muted: "text-snow/70" },
  lime: { box: "bg-lime text-ink", date: "text-ink", muted: "text-ink" },
};

function Tile({ event: e, look }: { event: FeedEvent; look: keyof typeof LOOKS }) {
  if (e.cover) return <PosterTile event={e} cover={e.cover} />;
  const s = LOOKS[look];
  return (
    <Link href={`/discover/${e.id}`} className={`flex aspect-square w-full flex-col justify-between overflow-hidden p-3 ${s.box}`}>
      <span className="flex items-center justify-between gap-2">
        <span className={`text-label uppercase ${s.date}`}>{shortDate(e)}</span>
        {e.squads > 0 && <Users size={16} aria-hidden className="shrink-0" />}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="line-clamp-3 text-body font-bold">{e.name}</span>
        <span className={`truncate text-body-sm ${s.muted}`}>
          {e.city}
          {e.squads > 0 && <span className="sr-only">, {e.squads} squads</span>}
        </span>
      </span>
    </Link>
  );
}

// pe pink totul e text black opac (design-system: fără text mic transparent pe roșu/pink)
function HeroTile({ event: e }: { event: FeedEvent }) {
  if (e.cover) return <PosterTile event={e} cover={e.cover} />;
  return (
    <Link href={`/discover/${e.id}`} className="flex aspect-square w-full flex-col justify-between overflow-hidden bg-pink p-4 text-black">
      <span className="flex items-center justify-between gap-2">
        <span className="text-label uppercase">{shortDate(e)}</span>
        {e.squads > 0 && (
          <span className="flex items-center gap-1.5 rounded-full bg-ink px-3 py-1.5 text-chip text-snow">
            <Users size={16} aria-hidden />
            {e.squads} {e.squads === 1 ? "squad" : "squads"}
          </span>
        )}
      </span>
      <span className="flex flex-col uppercase">
        {e.lineup.slice(0, 3).map((a, i) => (
          <span
            key={a.id}
            className={`break-words font-display ${i > 0 ? "text-title-sm" : a.name.length <= 6 ? "text-display-lg" : "text-display-md"}`}
          >
            {a.name}
          </span>
        ))}
      </span>
      <span className="flex flex-col">
        <span className="text-body font-bold">{e.name}</span>
        <span className="text-body-sm font-semibold">{e.venue}</span>
      </span>
    </Link>
  );
}

// cu afiș: afișul întreg (are deja titlul și data pe el), cu creditul sub el, mereu vizibil (Ghid §3, §4)
function PosterTile({ event: e, cover }: { event: FeedEvent; cover: NonNullable<FeedEvent["cover"]> }) {
  return (
    <Link href={`/discover/${e.id}`} className="flex aspect-square w-full flex-col overflow-hidden bg-black">
      {/* eslint-disable-next-line @next/next/no-img-element -- imagine din public/; next/image nu aduce nimic la o singură țiglă */}
      <img src={cover.path} alt={`${e.name} poster`} className="min-h-0 w-full flex-1 object-contain" />
      {/* creditul se vede întreg: pe țigla mică „Imagine generată AI” nu încape pe un rând */}
      <span className="line-clamp-2 shrink-0 px-3 py-1 text-body-sm text-snow/70">{cover.credit}</span>
    </Link>
  );
}

function MapTile({ events }: { events: FeedEvent[] }) {
  const cities = new Set(events.map((e) => e.city)).size;
  return (
    <Link href="/discover?view=map" className="relative flex aspect-square w-full flex-col justify-between overflow-hidden bg-ink p-3">
      <span className="flex w-fit items-center gap-1.5 rounded-full bg-lime px-3 py-1.5 text-chip text-ink">
        <MapIcon size={16} aria-hidden />
        Map
      </span>
      <MiniMap events={events} />
      <span className="text-body font-bold">
        {events.length} {events.length === 1 ? "night" : "nights"} · {cities} {cities === 1 ? "city" : "cities"}
      </span>
    </Link>
  );
}

// „AI edit”: conținutul generat de AI e etichetat (design-system, Accesibilitate; Art. 9.2)
function DropTile({ drop }: { drop: NonNullable<LastDrop> }) {
  return (
    <a href={drop.url} target="_blank" rel="noopener" className="flex aspect-square w-full flex-col justify-between overflow-hidden border border-pink bg-black p-3">
      <span className="flex items-center justify-between gap-2">
        <span className="rounded-full bg-snow/12 px-3 py-1.5 text-chip">AI edit</span>
        <Play size={20} aria-hidden className="shrink-0 text-lime" />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="text-body font-bold">Last DROP</span>
        <span className="truncate text-body-sm text-snow/70">{drop.eventName}</span>
        <span className="sr-only">, opens the video</span>
      </span>
    </a>
  );
}
