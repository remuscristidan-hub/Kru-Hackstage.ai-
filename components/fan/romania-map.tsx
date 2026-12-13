"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { motion, useInView, useReducedMotion } from "motion/react";
import { ArrowRight, ChevronRight, Map as MapIcon } from "lucide-react";
import type { FeedEvent } from "@/components/fan/event-card";
import { kindLabel, monthKey } from "@/components/fan/event-date";
import { EASE_ENTER, enter, slow, staggerDelay } from "@/components/fan/motion";

// Conturul României, simplificat: (lng, lat), în sensul acelor de ceasornic, din colțul de nord-vest.
// shortcut: ~70 de puncte ajung pentru un contur recognoscibil pe telefon; pentru zoom și străzi, Leaflet sau MapLibre (după demo)
const BORDER: [number, number][] = [
  [22.88, 47.95], [23.15, 48.08], [23.5, 48.0], [23.9, 47.96], [24.25, 47.9], [24.6, 47.96], [24.9, 47.72], [25.25, 47.88],
  [25.6, 47.94], [26.0, 47.99], [26.3, 48.2], [26.63, 48.26],
  // Prutul
  [27.0, 48.13], [27.25, 47.82], [27.55, 47.47], [27.8, 47.2], [28.1, 46.98], [28.22, 46.6], [28.1, 46.25], [28.2, 45.9],
  [28.15, 45.6], [28.2, 45.47],
  // Dunărea până la mare, apoi litoralul
  [28.6, 45.3], [28.95, 45.3], [29.25, 45.42], [29.7, 45.22], [29.67, 45.0], [29.55, 44.82], [29.05, 44.7], [28.85, 44.45],
  [28.65, 44.2], [28.62, 43.95], [28.58, 43.74],
  // Dobrogea de sud, apoi Dunărea spre vest
  [28.0, 43.82], [27.7, 43.96], [27.27, 44.12], [26.7, 44.06], [26.1, 43.96], [25.9, 43.85], [25.4, 43.63], [24.8, 43.72],
  [24.3, 43.7], [23.7, 43.8], [23.2, 43.85], [22.9, 44.0], [22.7, 44.25], [22.65, 44.55], [22.4, 44.72], [22.15, 44.48],
  [21.65, 44.72], [21.38, 44.81],
  // granița de vest
  [21.5, 45.15], [21.0, 45.35], [20.8, 45.5], [20.75, 45.75], [20.4, 45.95], [20.26, 46.12], [20.75, 46.18], [21.2, 46.4],
  [21.3, 46.8], [21.65, 47.0], [21.9, 47.4], [22.2, 47.7], [22.6, 47.85],
];
// Carpații, doar ca decor: din Maramureș spre curbură, apoi spre vest (aproximativ, fără relief)
const CARPATHIANS: [number, number][] = [
  [24.45, 47.75], [25.35, 47.35], [25.75, 46.8], [26.05, 46.2], [26.4, 45.75], [25.9, 45.45], [25.0, 45.45], [24.0, 45.4],
  [23.0, 45.3], [22.4, 45.1],
];

// proiecție echirectangulară, cu longitudinea strânsă la latitudinea României (cos 46°)
const [WEST, EAST, NORTH, SOUTH] = [20, 30, 48.5, 43.4];
const KX = Math.cos((46 * Math.PI) / 180);
const UNIT = 50;
const VB_W = (EAST - WEST) * KX * UNIT;
const VB_H = (NORTH - SOUTH) * UNIT;
const project = (lat: number, lng: number) => [(lng - WEST) * KX * UNIT, (NORTH - lat) * UNIT] as const;
const line = (points: [number, number][]) => `M${points.map(([lng, lat]) => project(lat, lng).map((n) => n.toFixed(1)).join(" ")).join(" L")}`;
const OUTLINE = `${line(BORDER)} Z`;
const ARC = line(CARPATHIANS);
// grila de puncte din interiorul țării, ca un panou de lumini de festival
const DOT = 8.5;
// două orașe mai apropiate de atât (Mamaia și Costinești) se depărtează: la 375 px, ~44 px între centre, cât o zonă de tap
const MIN_GAP = 40;
// unde stă eticheta față de marker
const LABEL_POS = {
  top: "bottom-full left-1/2 -translate-x-1/2 items-center text-center",
  bottom: "top-full left-1/2 -translate-x-1/2 items-center text-center",
  left: "right-full top-1/2 -translate-y-1/2 items-end text-right",
  right: "left-full top-1/2 -translate-y-1/2 items-start text-left",
  "below-left": "top-full right-1/2 mr-1 items-end text-right",
};
// eticheta stă unde nu acoperă vecinii; un oraș nou din DB primește eticheta dedesubt
const LABEL_SIDE: Record<string, keyof typeof LABEL_POS> = {
  Oradea: "top",
  "Cluj-Napoca": "right",
  Iași: "bottom",
  Timișoara: "bottom",
  Sibiu: "left",
  // dedesubt, spre stânga: drept dedesubt, data ar intra sub marker-ul din București
  Brașov: "below-left",
  Focșani: "right",
  // spre stânga ar atinge eticheta de la Brașov, dedesubt drept pe cea de la Costinești
  București: "below-left",
  // la dreapta n-are loc (marginea ecranului), sus s-ar lipi de Focșani
  Mamaia: "left",
  Costinești: "left",
};
// mărimea marker-ului după numărul de seri din oraș
const MARKER_SIZE = ["size-6", "size-6", "size-7", "size-8", "size-9"];
const markerSize = (n: number) => MARKER_SIZE[Math.min(n, MARKER_SIZE.length - 1)];
// orașele apar după ce s-a desenat conturul (400 ms), în ordinea primei seri: harta spune cum curge anul
const popDelay = (rank: number) => ({ animationDelay: `${450 + Math.min(rank, 10) * 60}ms` });

type City = { city: string; x: number; y: number; nights: FeedEvent[]; featured: boolean };

const byDate = (a: FeedEvent, b: FeedEvent) => a.startsAt.localeCompare(b.startsAt);

// serile viitoare cu coordonate, câte un punct pe oraș (contracte.md: pentru demo, coordonatele orașului), sortate după prima seară
function layoutCities(events: FeedEvent[]): City[] {
  const placed = events.filter((e) => e.upcoming && e.lat !== null && e.lng !== null).toSorted(byDate);
  const cities = [...Map.groupBy(placed, (e) => e.city)].map(([city, nights]) => {
    const [x, y] = project(nights[0].lat!, nights[0].lng!);
    return { city, x, y, nights, featured: nights.some((e) => e.featured) };
  });
  // câteva treceri ajung pentru 10 orașe; perechile apropiate se împing simetric, pe linia dintre ele
  for (let pass = 0; pass < 4; pass++) {
    for (let i = 0; i < cities.length; i++) {
      for (let j = i + 1; j < cities.length; j++) {
        const [a, b] = [cities[i], cities[j]];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d >= MIN_GAP) continue;
        const push = (MIN_GAP - d) / 2;
        const [ux, uy] = d === 0 ? [0, 1] : [dx / d, dy / d];
        a.x -= ux * push;
        a.y -= uy * push;
        b.x += ux * push;
        b.y += uy * push;
      }
    }
  }
  for (const c of cities) c.y = Math.min(Math.max(c.y, 16), VB_H - 16);
  return cities;
}

// Banda hărții din grila Discover, pe toată lățimea: aceeași hartă ca vederea Map, mai mică, cu orașul următoarei seri
// care pulsează și seara în față. Toată banda e linkul spre harta mare. Punctele se aprind când banda intră pe ecran
export function MapBand({ events }: { events: FeedEvent[] }) {
  const reduce = useReducedMotion();
  const svg = useRef<SVGSVGElement>(null);
  const seen = useInView(svg, { once: true, amount: 0.4 });
  const cities = layoutCities(events);
  const nights = cities.flatMap((c) => c.nights).toSorted(byDate);
  const next = nights[0];
  if (!next) return null;

  return (
    <Link
      href="/discover?view=map"
      className="flex flex-col gap-3 overflow-hidden bg-ink p-5 transition-transform duration-150 active:scale-97"
    >
      <span className="flex items-center justify-between gap-2">
        <span className="flex w-fit items-center gap-1.5 rounded-full bg-lime px-3 py-1.5 text-chip text-ink">
          <MapIcon size={16} aria-hidden />
          Map
        </span>
        <span className="text-chip text-snow/70 tabular-nums">
          {nights.length} {nights.length === 1 ? "night" : "nights"} ahead · {cities.length} {cities.length === 1 ? "city" : "cities"}
        </span>
      </span>
      <svg ref={svg} viewBox={`0 0 ${VB_W} ${VB_H}`} className="h-auto w-full" aria-hidden>
        <defs>
          <pattern id="ro-band-dots" width={DOT} height={DOT} patternUnits="userSpaceOnUse">
            <circle cx={DOT / 2} cy={DOT / 2} r={1.3} className="fill-snow/20" />
          </pattern>
          <clipPath id="ro-band-shape">
            <path d={OUTLINE} />
          </clipPath>
        </defs>
        <path d={OUTLINE} className="fill-black stroke-snow/30" strokeWidth={1.5} strokeLinejoin="round" />
        <g clipPath="url(#ro-band-shape)">
          <motion.rect
            x={0}
            y={0}
            height={VB_H}
            fill="url(#ro-band-dots)"
            initial={{ width: 0 }}
            animate={{ width: seen ? VB_W : 0 }}
            transition={reduce ? { duration: 0 } : { duration: 0.8, ease: EASE_ENTER }}
          />
        </g>
        <path d={ARC} className="fill-none stroke-pink/50" strokeWidth={2} strokeDasharray="0.1 6" strokeLinecap="round" />
        {cities.map((c) => {
          const isNext = c.city === next.city;
          const r = 5 + Math.min(c.nights.length, 4) * 1.6;
          return isNext ? (
            <g key={c.city}>
              <circle cx={c.x} cy={c.y} r={r} className="origin-center animate-pin-ping fill-pink transform-fill" />
              <circle cx={c.x} cy={c.y} r={r} className="fill-pink stroke-black" strokeWidth={2} />
            </g>
          ) : (
            <circle key={c.city} cx={c.x} cy={c.y} r={r} className={`${c.featured ? "fill-lime" : "fill-snow"} stroke-black`} strokeWidth={2} />
          );
        })}
      </svg>
      <span className="flex items-end justify-between gap-3">
        <span className="flex min-w-0 flex-col gap-1">
          <span className="text-label text-pink uppercase">
            Next · {next.month} {next.day} · {next.city}
          </span>
          <span className="truncate font-display text-title">{next.name}</span>
        </span>
        <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-full bg-lime text-ink">
          <ArrowRight size={20} />
        </span>
      </span>
      <span className="sr-only">Open the map of upcoming nights</span>
    </Link>
  );
}

export function RomaniaMap({ events }: { events: FeedEvent[] }) {
  const reduce = useReducedMotion();
  const [chosenMonth, setMonth] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const cities = layoutCities(events);
  const nights = cities.flatMap((c) => c.nights).toSorted(byDate);
  // serile viitoare fără coordonate (ex. în afara țării) rămân doar în listă
  const missing = events.filter((e) => e.upcoming && (e.lat === null || e.lng === null)).length;
  const months = [...new Set(nights.map((e) => monthKey(e.startsAt)))];
  // anul apare lângă lună doar dacă serile trec dintr-un an în altul
  const manyYears = new Set(months.map((m) => m.slice(0, 4))).size > 1;
  const monthName = (m: string) => {
    const first = nights.find((e) => monthKey(e.startsAt) === m)!;
    return manyYears ? `${first.month} ’${m.slice(2, 4)}` : first.month;
  };
  // un filtru din Discover poate scoate luna aleasă: atunci harta revine la tot anul
  const month = chosenMonth && months.includes(chosenMonth) ? chosenMonth : null;
  const inMonth = (e: FeedEvent) => month === null || monthKey(e.startsAt) === month;
  const visible = nights.filter(inMonth);
  const live = cities.filter((c) => c.nights.some(inMonth));
  // orașul ales; fără alegere (sau fără seri în luna aleasă), cel cu cea mai apropiată seară
  const active = live.find((c) => c.city === picked) ?? live.find((c) => c.city === visible[0]?.city);
  const list = active ? active.nights.filter(inMonth) : [];
  const rank = new Map(cities.map((c, i) => [c.city, i]));

  if (cities.length === 0) {
    return (
      <section className="flex flex-col items-start gap-2">
        <p className="font-display text-title-sm">No upcoming nights on the map.</p>
        <p className="text-body text-snow/70">Past nights stay in the list.</p>
      </section>
    );
  }

  return (
    <section aria-labelledby="map-title" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id="map-title" className="text-label text-snow/70 uppercase">
          Nights ahead
        </h2>
        <p className="font-display text-title tabular-nums" aria-live="polite">
          {visible.length} {visible.length === 1 ? "night" : "nights"} · {live.length} {live.length === 1 ? "city" : "cities"}
        </p>
      </div>

      {months.length > 1 && (
        <div role="group" aria-label="Month" className="-mx-6 flex gap-2 overflow-x-auto px-6">
          {[null, ...months].map((m) => {
            const on = m === month;
            return (
              <button
                key={m ?? "all"}
                type="button"
                aria-pressed={on}
                onClick={(ev) => {
                  setMonth(m);
                  ev.currentTarget.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest", inline: "center" });
                }}
                className={`relative flex min-h-11 shrink-0 items-center rounded-full border px-4 text-chip transition-colors duration-250 ${on ? "border-transparent text-ink" : "border-snow/20"}`}
              >
                {/* pastila lime alunecă de la luna veche la cea nouă, ca la filtrele din Discover */}
                {on && <motion.span layoutId="month-pill" aria-hidden className="absolute inset-0 rounded-full bg-lime" transition={enter} />}
                <span className="relative">{m === null ? "All year" : monthName(m)}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* pe toată lățimea ecranului: marker-ele și etichetele au nevoie de fiecare pixel */}
      <div className="relative -mx-6">
        <svg viewBox={`0 0 ${VB_W} ${VB_H}`} className="h-auto w-full" aria-hidden>
          <defs>
            <pattern id="ro-map-dots" width={DOT} height={DOT} patternUnits="userSpaceOnUse">
              <circle cx={DOT / 2} cy={DOT / 2} r={1.3} className="fill-snow/20" />
            </pattern>
            <clipPath id="ro-map-shape">
              <path d={OUTLINE} />
            </clipPath>
          </defs>
          {/* conturul se desenează, punctele se aprind de la vest la est, apoi apar orașele */}
          <motion.path
            d={OUTLINE}
            className="fill-ink stroke-snow/30"
            strokeWidth={1.5}
            strokeLinejoin="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={reduce ? { duration: 0 } : slow} // MotionConfig nu oprește pathLength; initial rămâne la fel ca pe server
          />
          <g clipPath="url(#ro-map-shape)">
            <motion.rect
              x={0}
              y={0}
              height={VB_H}
              fill="url(#ro-map-dots)"
              initial={{ width: 0 }}
              animate={{ width: VB_W }}
              transition={reduce ? { duration: 0 } : { duration: 0.8, ease: EASE_ENTER, delay: 0.15 }}
            />
          </g>
          <path
            d={ARC}
            style={{ animationDelay: "400ms" }}
            className="animate-fade-in fill-none stroke-pink/50"
            strokeWidth={2}
            strokeDasharray="0.1 6"
            strokeLinecap="round"
          />
          <text transform={`translate(${VB_W - 9} 222) rotate(90)`} textAnchor="middle" className="fill-snow/70 text-label">
            BLACK SEA
          </text>
        </svg>

        <ul aria-label="Cities with upcoming nights" className="absolute inset-0">
          {cities.map((c) => {
            const here = c.nights.filter(inMonth);
            const n = here.length;
            const on = c.city === active?.city;
            const side = LABEL_SIDE[c.city] ?? "bottom";
            return (
              <li
                key={c.city}
                className={`absolute -translate-x-1/2 -translate-y-1/2 ${on ? "z-10" : ""}`}
                style={{ left: `${(c.x / VB_W) * 100}%`, top: `${(c.y / VB_H) * 100}%` }}
              >
                <div className="relative flex size-11 items-center justify-center">
                  {n > 0 ? (
                    <button
                      type="button"
                      aria-pressed={on}
                      aria-label={`${c.city}: ${n} ${n === 1 ? "night" : "nights"}, next on ${here[0].date}`}
                      onClick={() => setPicked(c.city)}
                      className="relative flex size-11 items-center justify-center rounded-full transition-transform duration-150 active:scale-90"
                    >
                      {on && <span aria-hidden className={`absolute ${markerSize(n)} animate-pin-ping rounded-full bg-pink`} />}
                      <span
                        style={popDelay(rank.get(c.city) ?? 0)}
                        className={`relative flex ${markerSize(n)} animate-pop items-center justify-center rounded-full border-2 border-black text-chip font-bold tabular-nums transition-colors duration-250 ${on ? "bg-pink text-black" : c.featured ? "bg-lime text-ink" : "bg-snow text-ink"}`}
                      >
                        {n}
                      </span>
                    </button>
                  ) : (
                    // fără seri în luna aleasă: orașul rămâne pe hartă, stins, ca harta să nu sară
                    <span aria-hidden className="size-3 rounded-full bg-snow/30" />
                  )}
                  <span
                    aria-hidden
                    style={popDelay(rank.get(c.city) ?? 0)}
                    className={`pointer-events-none absolute flex animate-fade-in flex-col whitespace-nowrap transition-opacity duration-250 ${LABEL_POS[side]} ${n > 0 ? "" : "opacity-30"}`}
                  >
                    <span className="text-chip font-bold">{c.city}</span>
                    {n > 0 && (
                      <span className={`text-label uppercase transition-colors duration-250 ${on ? "text-pink" : "text-lime"}`}>
                        {here[0].month} {here[0].day}
                      </span>
                    )}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-body-sm text-snow/70">
        <span className="flex items-center gap-2">
          <span className="size-3 rounded-full bg-lime" aria-hidden /> Featured
        </span>
        <span className="flex items-center gap-2">
          <span className="size-3 rounded-full bg-snow" aria-hidden /> More nights
        </span>
        <span>Tap a city to see its nights.</span>
      </div>

      {active && (
        <section aria-labelledby="city-nights" className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-3" aria-live="polite">
            <h3 id="city-nights" className="font-display text-title-sm">
              {active.city}
            </h3>
            <span className="text-body-sm text-snow/70">
              {list.length} {list.length === 1 ? "night" : "nights"}
            </span>
          </div>
          {/* key: alt oraș sau altă lună, rândurile intră din nou, pe rând */}
          <ul key={`${active.city}-${month ?? "all"}`} className="flex flex-col gap-2">
            {list.map((e, i) => {
              const headliner = e.lineup.find((a) => a.headliner)?.name;
              return (
                <li key={e.id} style={{ animationDelay: `${staggerDelay(i) * 1000}ms` }} className="animate-rise">
                  <Link
                    href={`/discover/${e.id}?from=map`}
                    className="flex items-center gap-3 rounded-tile bg-ink px-4 py-3 transition-transform duration-150 active:scale-97"
                  >
                    <span className="flex w-11 shrink-0 flex-col items-center">
                      <span className="text-label text-lime uppercase">{e.month}</span>
                      <span className="font-display text-title-sm tabular-nums">{e.day}</span>
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate font-bold">{e.name}</span>
                      <span className="truncate text-body-sm text-snow/70">
                        {[headliner, kindLabel(e.kind)].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    <ChevronRight size={20} aria-hidden className="shrink-0 text-snow/70" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {missing > 0 && (
        <p className="text-body-sm text-snow/70">
          {missing} upcoming {missing === 1 ? "night isn't" : "nights aren't"} on the map yet. Switch to the list to see all.
        </p>
      )}
    </section>
  );
}
