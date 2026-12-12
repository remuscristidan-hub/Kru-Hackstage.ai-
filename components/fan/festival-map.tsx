"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ZONE_KEY, ZONES, zoneOf } from "@/components/fan/festival-zones";
import { initials } from "@/components/fan/initials";
import { useFanProfile } from "@/hooks/use-join-squad";
import { useSquadMembers } from "@/hooks/use-squad-members";
import drone from "@/nibiru/renders/NIGHT_Drone.png";

// Harta 3D a festivalului: cadrul de dronă din scena Blender, cu zonele și squad-ul tău pe ele.
// Tap pe o zonă = „sunt aici”, aceeași alegere ca pe Live (pentru SOS)
export function FestivalMap({ eventId }: { eventId: string }) {
  const profile = useFanProfile();
  // squad-ul apare doar dacă e la evenimentul ăsta
  const squadId = profile?.eventId === eventId ? profile.squadId : null;
  const { members, error } = useSquadMembers(squadId);
  const [myZone, setMyZone] = useState<number | null>(null);

  useEffect(() => {
    const saved = sessionStorage.getItem(ZONE_KEY);
    if (saved !== null && ZONES[Number(saved)]) queueMicrotask(() => setMyZone(Number(saved)));
  }, []);

  function pickZone(i: number) {
    setMyZone(i);
    sessionStorage.setItem(ZONE_KEY, String(i));
  }

  // undefined = profilul încă se citește din localStorage: fără mesaje despre squad până atunci
  const loading = profile === undefined;
  const crew = squadId ? (members ?? []).filter((m) => m.id !== profile?.profileId) : [];

  return (
    <section aria-labelledby="site-title" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="site-title" className="text-label text-snow/70 uppercase">
          {squadId ? `${profile?.squadName ?? "Your squad"} on the site` : "The site"}
        </h2>
        <span className="text-body-sm text-snow/70">Swipe · tap where you are</span>
      </div>
      {/* cadrul e 16:9: pe telefon îl ținem înalt și îl derulăm, altfel zonele ar fi prea mici */}
      <div className="-mx-6 flex overflow-x-auto px-6">
        <div className="relative aspect-video h-96 shrink-0 overflow-hidden rounded-sheet">
          <Image
            src={drone}
            alt="Aerial view of the festival site at night: stages, food court, lunapark and the entrance by the sea"
            fill
            sizes="683px"
            placeholder="blur"
            priority
            className="object-cover"
          />
          {ZONES.map((zone, i) => {
            const here = crew.filter((m) => zoneOf(m.id) === i);
            const mine = myZone === i;
            return (
              <button
                key={zone.name}
                onClick={() => pickZone(i)}
                aria-pressed={mine}
                aria-label={`${zone.name}${here.length ? `, ${here.map((m) => m.handle).join(", ")}` : ""}`}
                className={`absolute flex min-h-11 -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-full px-3 text-chip font-semibold whitespace-nowrap ${
                  mine ? "bg-lime text-ink" : "border border-pink bg-black text-snow"
                }`}
                style={{ left: `${zone.x}%`, top: `${zone.y}%` }}
              >
                {zone.name}
                {(mine || here.length > 0) && (
                  <span className="flex -space-x-2">
                    {mine && profile && (
                      <Avatar className="size-6 ring-2 ring-lime">
                        <AvatarFallback className="bg-ink font-bold text-lime">
                          <span className="text-tab">{initials(profile.nickname)}</span>
                        </AvatarFallback>
                      </Avatar>
                    )}
                    {here.map((m) => (
                      <Avatar key={m.id} className="size-6 ring-2 ring-black">
                        <AvatarFallback className="bg-snow font-bold text-ink">
                          <span className="text-tab">{initials(m.handle)}</span>
                        </AvatarFallback>
                      </Avatar>
                    ))}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      {/* Art. 9.2 și contracte.md, Ghid §4: creditul stă mereu lângă imagine */}
      <p className="text-body-sm text-snow/70">Imagine generată AI. Spots are illustrative, not live GPS.</p>
      {error ? (
        <p role="alert" className="text-body font-semibold text-pink">
          Couldn&apos;t load your crew. Their spots show up when the connection is back.
        </p>
      ) : (
        !loading && !squadId && <p className="text-body text-snow/70">Join a squad at this event to see your crew on the map.</p>
      )}
    </section>
  );
}
