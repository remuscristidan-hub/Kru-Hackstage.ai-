"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Heart, Send, Users } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { kindLabel } from "@/components/fan/event-date";
import { initials } from "@/components/fan/initials";

export type FeedEvent = {
  id: string;
  name: string;
  venue: string;
  city: string;
  kind: string;
  featured: boolean;
  date: string;
  coverPath: string | null;
  squads: number;
  lineup: { id: string; name: string; headliner: boolean }[];
};

const ICON_BUTTON =
  "flex size-11 items-center justify-center rounded-full transition-transform duration-150 active:scale-90 motion-reduce:transition-none";

// Postarea e a evenimentului, nu a artistului: un artist real n-ar posta nimic în aplicația noastră (contracte.md, Ghid §3).
// Creditul afișului (cover_credit) și pozele artiștilor (photo_path) vin după migrația Backend.
export function EventCard({ event, liked, onLike }: { event: FeedEvent; liked: boolean; onLike: () => void }) {
  const [copied, setCopied] = useState(false);
  const headliner = event.lineup.find((a) => a.headliner) ?? event.lineup[0];
  const others = event.lineup.filter((a) => a !== headliner).map((a) => a.name);
  const href = `/discover/${event.id}` as const;

  async function share() {
    const url = `${location.origin}${href}`;
    if (navigator.share) return navigator.share({ title: event.name, url }).catch(() => {});
    await navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <article aria-labelledby={`post-${event.id}`} className="flex flex-col gap-3">
      <header className="flex items-center gap-3">
        <Avatar className="size-10 ring-2 ring-pink ring-offset-2 ring-offset-black">
          <AvatarFallback className="bg-snow font-bold text-ink">
            {/* mărimea pe span: tailwind-merge ar lua text-tab drept culoare și ar șterge text-ink */}
            <span className="text-tab">{initials(event.name)}</span>
          </AvatarFallback>
        </Avatar>
        <div className="flex min-w-0 flex-1 flex-col">
          <h2 id={`post-${event.id}`} className="truncate text-body font-bold">
            {event.name}
          </h2>
          <p className="truncate text-body-sm text-snow/70">
            {event.venue} · {event.city}
          </p>
        </div>
        {event.featured && (
          <span className="shrink-0 -rotate-4 rounded-sticker bg-lime px-3 py-1.5 text-chip font-bold text-ink">FEATURED</span>
        )}
      </header>

      {/* afișul pe toată lățimea, ca o postare; fără afiș, unul făcut din tokens */}
      <Link href={href} aria-label={`See squads for ${event.name}`} className="relative -mx-6 block aspect-4/5 overflow-hidden bg-ink">
        {event.coverPath ? (
          <Image src={event.coverPath} alt="" fill sizes="(max-width: 560px) 100vw, 560px" className="object-cover" />
        ) : (
          <div aria-hidden className="flex size-full flex-col justify-between p-6">
            <p className="text-label text-snow/70 uppercase">{kindLabel(event.kind)}</p>
            <div className="flex flex-col gap-4">
              <p className="font-display text-display-md break-words uppercase">{event.name}</p>
              {headliner && (
                <div className="flex flex-col gap-1">
                  <p className="font-display text-title text-lime uppercase">{headliner.name}</p>
                  {others.length > 0 && <p className="text-body-lg text-snow/70">{others.join(" · ")}</p>}
                </div>
              )}
            </div>
            <p className="flex justify-between gap-4 text-label uppercase">
              <span>{event.date}</span>
              <span className="truncate">{event.city}</span>
            </p>
          </div>
        )}
      </Link>

      <div className="-my-1 -ml-2.5 flex items-center">
        <button className={ICON_BUTTON} onClick={onLike} aria-pressed={liked} aria-label={`Like ${event.name}`}>
          <Heart size={26} aria-hidden className={liked ? "fill-pink text-pink" : undefined} />
        </button>
        <Link href={href} className={ICON_BUTTON} aria-label={`Squads for ${event.name}`}>
          <Users size={26} aria-hidden />
        </Link>
        <button className={ICON_BUTTON} onClick={share} aria-label={`Share ${event.name}`}>
          <Send size={24} aria-hidden />
        </button>
        <span role="status" className="text-body-sm text-snow/70">
          {copied ? "Link copied" : ""}
        </span>
      </div>

      <p className="text-body font-bold">{event.squads === 0 ? "No squads yet" : `${event.squads} squads looking for fans`}</p>
      {headliner && (
        <p className="text-body">
          <span className="font-bold">Headliner {headliner.name}</span>
          {others.length > 0 && <span className="text-snow/70"> with {others.join(", ")}</span>}
        </p>
      )}
      {event.squads > 0 && (
        <Link href={href} className="-my-3 inline-flex min-h-11 items-center self-start text-body text-snow/70">
          View all {event.squads} squads
        </Link>
      )}
      <p className="text-label text-snow/70 uppercase">
        {event.date} · {kindLabel(event.kind)}
      </p>
    </article>
  );
}
