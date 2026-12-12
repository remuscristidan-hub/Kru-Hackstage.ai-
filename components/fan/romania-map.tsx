"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import type { FeedEvent } from "@/components/fan/event-card";
import { slow } from "@/components/fan/motion";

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

// proiecție echirectangulară, cu longitudinea strânsă la latitudinea României (cos 46°)
const [WEST, EAST, NORTH, SOUTH] = [20, 30, 48.5, 43.4];
const KX = Math.cos((46 * Math.PI) / 180);
const UNIT = 50;
const VB_W = (EAST - WEST) * KX * UNIT;
const VB_H = (NORTH - SOUTH) * UNIT;
const project = (lat: number, lng: number) => [(lng - WEST) * KX * UNIT, (NORTH - lat) * UNIT] as const;
const OUTLINE = `M${BORDER.map(([lng, lat]) => project(lat, lng).map((n) => n.toFixed(1)).join(" ")).join(" L")} Z`;
// serile din același oraș stau una lângă alta: pe toată lățimea, 44 de unități înseamnă ≥ 45 px între pin-uri la 360 px
const SPREAD = 44;
// orașele apar unul după altul, după ce s-a desenat conturul (400 ms)
const popDelay = (i: number) => ({ animationDelay: `${300 + i * 50}ms` });

// harta mică din țigla de Discover: doar desen, țigla întreagă e linkul spre harta mare
export function MiniMap({ events }: { events: FeedEvent[] }) {
  return (
    <svg viewBox={`0 0 ${VB_W} ${VB_H}`} className="min-h-0 w-full flex-1" aria-hidden>
      <path d={OUTLINE} className="fill-none stroke-snow/30" strokeWidth={3} strokeLinejoin="round" />
      {events
        .filter((e) => e.lat !== null && e.lng !== null)
        .map((e) => {
          const [x, y] = project(e.lat!, e.lng!);
          return e.featured ? (
            // featured: un inel care pulsează în jurul pin-ului, ca pe harta unui festival „live”
            <g key={e.id}>
              <circle cx={x} cy={y} r={11} className="origin-center animate-pin-ping fill-lime transform-fill" />
              <circle cx={x} cy={y} r={11} className="fill-lime" />
            </g>
          ) : (
            <circle key={e.id} cx={x} cy={y} r={7} className="fill-snow" />
          );
        })}
    </svg>
  );
}

export function RomaniaMap({ events }: { events: FeedEvent[] }) {
  const reduce = useReducedMotion();
  const placed = events.filter((e) => e.lat !== null && e.lng !== null);
  const missing = events.length - placed.length;
  // serile din același oraș au aceleași coordonate (contracte.md: pentru demo, cele ale orașului)
  const byCity = Map.groupBy(placed, (e) => e.city);
  const cities = [...byCity].map(([city, list]) => {
    const [x, y] = project(list[0].lat!, list[0].lng!);
    // primul pin stă pe oraș, celelalte spre est (la vest de Cluj e Oradea); x = mijlocul grupului, pentru etichetă
    return { city, x: x + ((list.length - 1) / 2) * SPREAD, y, list };
  }).toSorted((a, b) => a.x - b.x);

  return (
    <section aria-labelledby="map-title" className="flex flex-col gap-3">
      <h2 id="map-title" className="text-label text-snow/70 uppercase">
        Nights on the map
      </h2>
      {/* pe toată lățimea ecranului: altfel pin-urile din același oraș nu mai au loc de 44 px fiecare */}
      <div className="relative -mx-6">
        <svg viewBox={`0 0 ${VB_W} ${VB_H}`} className="h-auto w-full" aria-hidden>
          {/* conturul se desenează, apoi apar orașele și pin-urile, de la vest la est */}
          <motion.path
            d={OUTLINE}
            className="fill-ink stroke-snow/30"
            strokeWidth={1.5}
            strokeLinejoin="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={reduce ? { duration: 0 } : slow} // MotionConfig nu oprește pathLength; initial rămâne la fel ca pe server
          />
          {cities.map((c, i) => (
            <text key={c.city} x={c.x} y={c.y + 26} textAnchor="middle" style={popDelay(i)} className="animate-fade-in fill-snow text-chip">
              {c.city}
            </text>
          ))}
        </svg>
        <ul aria-label="Events on the map" className="absolute inset-0">
          {cities.flatMap((c, ci) =>
            c.list.map((e, i) => {
              const x = c.x + (i - (c.list.length - 1) / 2) * SPREAD;
              return (
                <li
                  key={e.id}
                  className="absolute -translate-x-1/2 -translate-y-1/2"
                  style={{ left: `${(x / VB_W) * 100}%`, top: `${(c.y / VB_H) * 100}%` }}
                >
                  <Link
                    href={`/discover/${e.id}?from=map`}
                    aria-label={`${e.name}, ${e.city}, ${e.date}`}
                    className="flex size-11 items-center justify-center rounded-full"
                  >
                    <span
                      style={popDelay(ci)}
                      className={`animate-pop ${e.featured ? "size-6 rounded-full border-2 border-black bg-lime" : "size-3 rounded-full bg-snow"}`}
                    />
                  </Link>
                </li>
              );
            }),
          )}
        </ul>
      </div>
      <div className="flex flex-wrap items-center gap-4 text-body-sm text-snow/70">
        <span className="flex items-center gap-2">
          <span className="size-3 rounded-full bg-lime" aria-hidden /> Featured
        </span>
        <span className="flex items-center gap-2">
          <span className="size-3 rounded-full bg-snow" aria-hidden /> More nights
        </span>
        <span>Tap a pin to open the night.</span>
      </div>
      {missing > 0 && (
        <p className="text-body-sm text-snow/70">
          {missing} {missing === 1 ? "night isn't" : "nights aren't"} on the map yet. Switch to the list to see all.
        </p>
      )}
    </section>
  );
}
