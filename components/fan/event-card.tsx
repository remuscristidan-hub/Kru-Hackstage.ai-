import Image from "next/image";
import Link from "next/link";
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
  lineup: { id: string; name: string; headliner: boolean }[];
};

// Fără poster: cardul rămâne pe contur, ca pe ecran să fie un singur card erou colorat.
// Creditul imaginii (cover_credit) și pozele artiștilor (photo_path) vin după migrația Backend.
export function EventCard({ event }: { event: FeedEvent }) {
  return (
    <Link
      href={`/discover/${event.id}`}
      className="relative flex flex-col gap-3 overflow-hidden rounded-card border border-pink p-5"
    >
      {event.featured && (
        <span className="absolute top-4 right-4 z-10 -rotate-4 rounded-sticker bg-lime px-3 py-1.5 text-chip font-bold text-ink">
          FEATURED
        </span>
      )}
      {event.coverPath && (
        <div className="relative -mx-5 -mt-5 aspect-4/5">
          <Image src={event.coverPath} alt="" fill sizes="(max-width: 560px) 100vw, 560px" className="object-cover" />
        </div>
      )}
      <p className="text-label text-snow/70 uppercase">
        {event.date} · {kindLabel(event.kind)}
      </p>
      {/* loc pentru sticker doar când există; break-words pentru numele lungi fără spații */}
      <h2 className={`font-display text-title break-words ${event.featured && !event.coverPath ? "pr-24" : ""}`}>{event.name}</h2>
      <p className="text-body-sm text-snow/70">
        {event.venue} · {event.city}
      </p>
      {event.lineup.length > 0 && (
        <div className="flex items-center">
          {event.lineup.map((artist, i) => (
            <Avatar key={artist.id} className={`size-8 ring-2 ring-black ${i > 0 ? "-ml-2.5" : ""}`}>
              <AvatarFallback className="bg-snow font-bold text-ink">
                {/* mărimea pe span: tailwind-merge ar lua text-tab drept culoare și ar șterge text-ink */}
                <span className="text-tab">{initials(artist.name)}</span>
              </AvatarFallback>
            </Avatar>
          ))}
          <span className="ml-3 truncate text-body-sm text-snow/70">
            {event.lineup.map((a, i) => (
              <span key={a.id} className={a.headliner ? "font-bold text-snow" : undefined}>
                {i > 0 && ", "}
                {a.name}
              </span>
            ))}
          </span>
        </div>
      )}
    </Link>
  );
}
