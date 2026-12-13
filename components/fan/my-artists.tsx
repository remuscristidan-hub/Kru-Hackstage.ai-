"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { initials } from "@/components/fan/initials";
import { createClient } from "@/lib/supabase/client";

// Artiștii pe care îi urmărește fanul (artist_follows, doar rândurile lui, RLS), pe Me: fiecare duce la pagina lui.
// Fără niciunul, secțiunea nu apare (Follow e pe pagina artistului, din line-up-ul serii sau din banda din Discover).
type Followed = { handle: string; name: string };

export function MyArtists({ profileId }: { profileId: string }) {
  const [artists, setArtists] = useState<Followed[] | null>(null);

  useEffect(() => {
    let active = true;
    const load = () =>
      createClient()
        .from("artist_follows")
        .select("created_at, artists(name, handle)")
        .eq("profile_id", profileId)
        .order("created_at", { ascending: false })
        .then(({ data }) => {
          if (!active) return;
          setArtists((data ?? []).flatMap((f) => (f.artists ? [{ handle: f.artists.handle, name: f.artists.name }] : [])));
        });
    load();
    const onVisible = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [profileId]);

  if (!artists || artists.length === 0) return null;
  return (
    <section aria-labelledby="my-artists" className="flex animate-rise flex-col gap-3">
      <h2 id="my-artists" className="text-label text-snow/70 uppercase">
        Artists you follow
      </h2>
      <ul role="list" className="-mx-6 flex gap-3 overflow-x-auto px-6 pb-1">
        {artists.map((a) => (
          <li key={a.handle} className="shrink-0">
            <Link
              href={`/a/${a.handle}`}
              className="flex w-20 flex-col items-center gap-2 text-center transition-transform duration-150 active:scale-97"
            >
              <span className="flex size-16 items-center justify-center rounded-full bg-lime font-display text-title-sm text-ink">
                {initials(a.name)}
              </span>
              <span className="line-clamp-2 text-body-sm font-semibold">{a.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
