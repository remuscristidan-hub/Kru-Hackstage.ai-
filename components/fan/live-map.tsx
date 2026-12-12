"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Siren } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { hotButton, outlineButton, primaryButton } from "@/components/fan/fan-button";
import { initials } from "@/components/fan/initials";
import { useFanProfile } from "@/hooks/use-join-squad";
import { createClient } from "@/lib/supabase/client";

// mock: zonele și pozițiile sunt fictive. mvp-si-demo.md: Live merge pe date mock, fără GPS real
const ZONES = ["Main stage", "Second stage", "Food court", "Chill zone", "Merch", "Entrance"];
const zoneOf = (id: string) => [...id].reduce((sum, c) => sum + c.charCodeAt(0), 0) % ZONES.length;
// zona aleasă rămâne la schimbarea tab-ului (doar în sesiunea browserului)
const ZONE_KEY = "kru.zone";
// ora ultimului SOS: pauza de 30 s rămâne și dacă fanul iese din tab și revine
const SOS_AT_KEY = "kru.sosAt";
// după un SOS, butonul se odihnește puțin: un tap din greșeală nu trimite zece mesaje în chat
const SOS_COOLDOWN_MS = 30_000;
const RLS_DENIED = "42501";

type Member = { id: string; handle: string };

export function LiveMap() {
  const profile = useFanProfile();
  const [members, setMembers] = useState<Member[] | null>(null);
  const [membersError, setMembersError] = useState(false);
  const [myZone, setMyZone] = useState<number | null>(null);
  const [sos, setSos] = useState<"idle" | "sending" | "sent" | "error" | "rejoin">("idle");
  const squadId = profile?.squadId;

  useEffect(() => {
    const saved = Number(sessionStorage.getItem(ZONE_KEY));
    if (sessionStorage.getItem(ZONE_KEY) !== null && ZONES[saved]) queueMicrotask(() => setMyZone(saved));
    if (Date.now() - Number(sessionStorage.getItem(SOS_AT_KEY)) < SOS_COOLDOWN_MS) queueMicrotask(() => setSos("sent"));
  }, []);

  useEffect(() => {
    if (sos !== "sent") return;
    const sentAt = Number(sessionStorage.getItem(SOS_AT_KEY)) || Date.now();
    const id = setTimeout(() => setSos("idle"), Math.max(0, sentAt + SOS_COOLDOWN_MS - Date.now()));
    return () => clearTimeout(id);
  }, [sos]);

  function pickZone(i: number) {
    setMyZone(i);
    sessionStorage.setItem(ZONE_KEY, String(i));
  }

  useEffect(() => {
    if (!squadId) return;
    let active = true;
    createClient()
      .from("squad_members")
      .select("joined_at, profiles(id, handle)")
      .eq("squad_id", squadId)
      .order("joined_at")
      .then(({ data, error }) => {
        if (!active) return;
        setMembersError(!!error);
        setMembers((data ?? []).map((m) => m.profiles));
      });
    return () => {
      active = false;
    };
  }, [squadId]);

  if (profile === undefined) return <div className="aspect-4/5 rounded-sheet bg-snow/12" />;

  // harta și SOS-ul sunt ale squad-ului (SOS-ul pleacă în chat): fanul solo n-are pe cine chema
  if (profile === null || !profile.squadId) {
    return (
      <section className="flex flex-col gap-3 rounded-card border border-pink p-5">
        <p className="text-label text-snow/70 uppercase">{profile ? "Filming solo" : "No squad yet"}</p>
        <p className="font-display text-title-sm">Join a squad to see your crew on the map.</p>
        <Link href={profile ? `/discover/${profile.eventId}` : "/discover"} className={primaryButton}>
          Find a squad
        </Link>
      </section>
    );
  }
  const mySquadId = profile.squadId;

  // până nu alege fanul, nu-l punem nicăieri: o zonă ghicită ar fi o minciună pe hartă și în SOS
  const here = myZone;
  const others = (members ?? []).filter((m) => m.id !== profile.profileId);

  // SOS cu un tap: mesajul pleacă în chatul squad-ului (RLS: doar membrii scriu acolo)
  async function sendSos() {
    if (!profile || sos === "sending" || sos === "sent") return;
    setSos("sending");
    const { error } = await createClient()
      .from("messages")
      .insert({
        squad_id: mySquadId,
        profile_id: profile.profileId,
        body: myZone === null ? "SOS: I'm lost. Call me or reply here!" : `SOS: I'm lost near ${ZONES[myZone]}. Come find me!`,
      });
    if (!error) sessionStorage.setItem(SOS_AT_KEY, String(Date.now()));
    setSos(!error ? "sent" : error.code === RLS_DENIED ? "rejoin" : "error");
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
                  onClick={() => pickZone(i)}
                  aria-pressed={mine}
                  aria-label={`${zone}${crew.length ? `, ${crew.map((m) => m.handle).join(", ")}` : ""}`}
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
        {membersError && (
          <p role="alert" className="text-body font-semibold text-pink">
            Couldn&apos;t load your crew. Their spots show up when the connection is back.
          </p>
        )}
        <p className="text-body-sm text-snow/70">Demo map: spots are illustrative, not live GPS.</p>
      </section>

      <section className="flex flex-col gap-2">
        {/* aria-disabled, nu disabled: butonul cu focus nu pierde focusul cât trece pauza */}
        <button onClick={sendSos} aria-disabled={sos === "sending" || sos === "sent"} className={hotButton}>
          <Siren size={20} aria-hidden />
          {sos === "sending" ? "Sending SOS…" : sos === "sent" ? "SOS sent" : "I'm lost"}
        </button>
        <p role="status" className={sos === "error" || sos === "rejoin" ? "text-body font-semibold text-pink" : "text-body text-snow/70"}>
          {sos === "sent"
            ? `${profile.squadName ?? "Your squad"} got your SOS in the chat.`
            : sos === "error"
              ? "SOS not sent. Check your connection and tap again."
              : sos === "rejoin"
                ? "SOS not sent: your session ran out. Join again, then tap again."
                : myZone === null
                  ? "One tap tells your squad you're lost. Tap your spot on the map first so they know where."
                  : `One tap tells your squad you're near ${ZONES[myZone]}.`}
        </p>
        {sos === "sent" && (
          <Link href={`/squads/${profile.squadId}`} className={outlineButton}>
            Open chat
          </Link>
        )}
        {sos === "rejoin" && (
          <Link href={`/join/${profile.squadId}`} className={primaryButton}>
            Join again
          </Link>
        )}
      </section>
    </>
  );
}
