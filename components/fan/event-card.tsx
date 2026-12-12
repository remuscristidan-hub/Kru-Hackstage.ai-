"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, ArrowUpRight, Share } from "lucide-react";
import { kindLabel } from "@/components/fan/event-date";

export type FeedEvent = {
  id: string;
  name: string;
  venue: string;
  city: string;
  kind: string;
  // cele 4 cu afiș: pin mai mare pe hartă
  featured: boolean;
  // punctul de pe harta României (contracte.md, „Feed de evenimente”); null = nu apare pe hartă
  lat: number | null;
  lng: number | null;
  date: string;
  day: string;
  month: string;
  squads: number;
  spotsLeft: number;
  lineup: { id: string; name: string; headliner: boolean }[];
};

// Line-up-ul tipărit ca pe un afiș de festival: mărimea scade odată cu billing-ul (contracte.md, Ghid §3)
const BILLING = ["font-display text-display-md", "font-display text-title", "font-display text-title-sm"];

// Biletul unei seri cu squad-uri: afișul sus, cotorul perforat jos e intrarea (spre squad-uri)
export function EventTicket({ event, hero }: { event: FeedEvent; hero: boolean }) {
  const [copied, setCopied] = useState(false);
  const href = `/discover/${event.id}` as const;
  // pe pink totul e text black opac (design-system: fără text mic transparent pe roșu/pink)
  const muted = hero ? "text-black" : "text-snow/70";

  async function share() {
    const url = `${location.origin}${href}`;
    if (navigator.share) return navigator.share({ title: event.name, url }).catch(() => {});
    await navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <article
      aria-labelledby={`event-${event.id}`}
      className={`relative flex flex-col overflow-hidden rounded-card transition-transform duration-150 active:scale-99 motion-reduce:transition-none ${
        hero ? "bg-pink text-black" : "bg-ink text-snow"
      }`}
    >
      <div className="flex flex-col gap-5 p-5">
        <p className={`flex justify-between gap-3 text-label uppercase ${muted}`}>
          <span>
            {event.date} · {kindLabel(event.kind)}
          </span>
          <span className="truncate">{event.city}</span>
        </p>
        <ol aria-label="Line-up" className="flex flex-col gap-1 uppercase">
          {event.lineup.map((artist, i) => (
            <li
              key={artist.id}
              className={`break-words ${BILLING[Math.min(i, BILLING.length - 1)]} ${
                i === 0 ? (hero ? "" : "text-lime") : i > 1 ? muted : ""
              }`}
            >
              {artist.name}
            </li>
          ))}
        </ol>
        <div className="flex flex-col">
          <h3 id={`event-${event.id}`} className="text-body-lg font-bold">
            {event.name}
          </h3>
          <p className={`text-body-sm font-semibold ${muted}`}>{event.venue}</p>
        </div>
      </div>

      {/* perforația: două scobituri în culoarea paginii și o linie punctată */}
      <div aria-hidden className="relative h-6">
        <span className="absolute top-0 -left-3 size-6 rounded-full bg-black" />
        <span className={`absolute inset-x-5 top-3 border-t-2 border-dashed ${hero ? "border-black/40" : "border-snow/20"}`} />
        <span className="absolute top-0 -right-3 size-6 rounded-full bg-black" />
      </div>

      <div className="flex items-center gap-2 py-2 pr-2 pl-5">
        {/* after:inset-0 face tot biletul apăsabil, cu un singur link pentru cititorul de ecran */}
        <Link
          href={href}
          className="flex min-h-12 flex-1 items-center justify-between gap-3 after:absolute after:inset-0 after:rounded-card"
        >
          <span className="flex flex-col">
            <span className="font-display text-title-sm tabular-nums">
              {event.squads} {event.squads === 1 ? "squad" : "squads"}
            </span>
            <span className={`text-body-sm font-semibold ${muted}`}>
              {event.spotsLeft > 0 ? `${event.spotsLeft} spots left` : "All squads full"}
            </span>
          </span>
          <span className="sr-only">Find your squad for {event.name}</span>
          <span
            aria-hidden
            className={`flex size-11 shrink-0 items-center justify-center rounded-full ${hero ? "bg-black text-pink" : "bg-lime text-ink"}`}
          >
            <ArrowRight size={22} />
          </span>
        </Link>
        <button
          onClick={share}
          aria-label={`Share ${event.name}`}
          className={`relative z-10 flex size-11 shrink-0 items-center justify-center rounded-full border ${hero ? "border-black" : "border-snow/20"}`}
        >
          <Share size={20} aria-hidden />
        </button>
      </div>
      <span role="status" className="sr-only">
        {copied ? "Link copied" : ""}
      </span>
    </article>
  );
}

// Serile fără squad-uri: un rând de program, cu data în stânga
export function EventRow({ event }: { event: FeedEvent }) {
  const headliner = event.lineup.find((a) => a.headliner) ?? event.lineup[0];
  const others = event.lineup.filter((a) => a !== headliner);
  return (
    <Link href={`/discover/${event.id}`} className="flex items-center gap-4 rounded-tile py-2">
      <span className="flex w-14 shrink-0 flex-col items-center rounded-tile border border-pink py-2">
        <span className="font-display text-title-sm tabular-nums">{event.day}</span>
        <span className="text-label uppercase">{event.month}</span>
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-body font-bold">{event.name}</span>
        {headliner && (
          <span className="truncate text-body-sm">
            <span className="font-semibold text-lime uppercase">{headliner.name}</span>
            {others.length > 0 && <span className="text-snow/70"> · {others.map((a) => a.name).join(" · ")}</span>}
          </span>
        )}
        <span className="truncate text-body-sm text-snow/70">
          {event.city} · {kindLabel(event.kind)}
        </span>
      </span>
      <ArrowUpRight size={20} aria-hidden className="shrink-0 text-snow/70" />
    </Link>
  );
}
