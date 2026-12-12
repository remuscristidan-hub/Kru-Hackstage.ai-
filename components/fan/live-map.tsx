"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Siren } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { buttonVariants } from "@/components/ui/button";
import { initials } from "@/components/fan/initials";
import { useFanProfile } from "@/hooks/use-join-squad";
import { createClient } from "@/lib/supabase/client";

// mock: înlocuiește cu varianta lg din components/ui/button când o restilizează Design+Pitch (56 px, pastilă)
const BUTTON = "h-14 w-full rounded-full px-6 text-button font-bold";

// mock: zonele și pozițiile sunt fictive. mvp-si-demo.md: Live merge pe date mock, fără GPS real
const ZONES = ["Main stage", "Second stage", "Food court", "Chill zone", "Merch", "Entrance"];
const zoneOf = (id: string) => [...id].reduce((sum, c) => sum + c.charCodeAt(0), 0) % ZONES.length;

type Member = { id: string; handle: string };

export function LiveMap() {
  const profile = useFanProfile();
  const [members, setMembers] = useState<Member[] | null>(null);
  const [myZone, setMyZone] = useState<number | null>(null);
  const [sos, setSos] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const squadId = profile?.squadId;

  useEffect(() => {
    if (!squadId) return;
    let active = true;
    createClient()
      .from("squad_members")
      .select("joined_at, profiles(id, handle)")
      .eq("squad_id", squadId)
      .order("joined_at")
      .then(({ data }) => active && setMembers((data ?? []).map((m) => m.profiles)));
    return () => {
      active = false;
    };
  }, [squadId]);

  if (profile === undefined) return <div className="aspect-4/5 rounded-sheet bg-snow/12" />;

  if (profile === null) {
    return (
      <section className="flex flex-col gap-3 rounded-card border border-pink p-5">
        <p className="text-label text-snow/70 uppercase">No squad yet</p>
        <p className="font-display text-title-sm">Join a squad to see your crew on the map.</p>
        <Link href="/discover" className={buttonVariants({ size: "lg", className: BUTTON })}>
          Find a squad
        </Link>
      </section>
    );
  }

  const here = myZone ?? zoneOf(profile.profileId);
  const others = (members ?? []).filter((m) => m.id !== profile.profileId);

  // SOS cu un tap: mesajul pleacă în chatul squad-ului (RLS: doar membrii scriu acolo)
  async function sendSos() {
    if (!profile) return;
    setSos("sending");
    const { error } = await createClient()
      .from("messages")
      .insert({
        squad_id: profile.squadId,
        profile_id: profile.profileId,
        body: `SOS: I'm lost near ${ZONES[here]}. Come find me!`,
      });
    setSos(error ? "error" : "sent");
  }

  return (
    <>
      <section aria-labelledby="map-title" className="flex flex-col gap-3 rounded-sheet bg-ink p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 id="map-title" className="text-label text-snow/70 uppercase">
            {profile.squadName} on the map
          </h2>
          <span className="text-body-sm text-snow/70">Tap where you are</span>
        </div>
        <ul className="grid grid-cols-2 gap-2">
          {ZONES.map((zone, i) => {
            const crew = others.filter((m) => zoneOf(m.id) === i);
            const mine = i === here;
            return (
              <li key={zone}>
                <button
                  onClick={() => setMyZone(i)}
                  aria-pressed={mine}
                  aria-label={`${zone}${mine ? ", you are here" : ""}${crew.length ? `, ${crew.map((m) => m.handle).join(", ")}` : ""}`}
                  className={`flex min-h-24 w-full flex-col justify-between gap-2 rounded-zone p-3 text-left ${mine ? "border border-lime bg-black" : "bg-snow/12"}`}
                >
                  <span className="text-chip font-semibold">{zone}</span>
                  <span className="flex -space-x-2">
                    {mine && (
                      <Avatar className="size-8 ring-2 ring-ink">
                        <AvatarFallback className="bg-lime font-bold text-ink">
                          <span className="text-tab">{initials(profile.nickname)}</span>
                        </AvatarFallback>
                      </Avatar>
                    )}
                    {crew.map((m) => (
                      <Avatar key={m.id} className="size-8 ring-2 ring-ink">
                        <AvatarFallback className="bg-snow font-bold text-ink">
                          <span className="text-tab">{initials(m.handle)}</span>
                        </AvatarFallback>
                      </Avatar>
                    ))}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="text-body-sm text-snow/70">Demo map: spots are illustrative, not live GPS.</p>
      </section>

      <section className="flex flex-col gap-2">
        <button
          onClick={sendSos}
          disabled={sos === "sending"}
          className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-pink px-6 text-button font-bold text-ink disabled:opacity-60"
        >
          <Siren size={20} aria-hidden />
          {sos === "sending" ? "Sending SOS…" : "I'm lost"}
        </button>
        <p aria-live="polite" className={sos === "error" ? "text-body font-semibold text-pink" : "text-body text-snow/70"}>
          {sos === "sent" ? (
            <>
              SOS sent to {profile.squadName}.{" "}
              <Link href={`/squads/${profile.squadId}`} className="underline">
                Open chat
              </Link>
            </>
          ) : sos === "error" ? (
            "SOS not sent. Try again."
          ) : (
            `One tap tells your squad you're near ${ZONES[here]}.`
          )}
        </p>
      </section>
    </>
  );
}
