"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion, type Transition } from "motion/react";
import { Check, Siren } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { hotButton, outlineButton, primaryButton } from "@/components/fan/fan-button";
import { initials } from "@/components/fan/initials";
import { ZONE_KEY, ZONES, zoneOf } from "@/components/fan/festival-zones";
import { enter, exit, slow, staggerDelay } from "@/components/fan/motion";
import { useFanProfile } from "@/hooks/use-join-squad";
import { useSquadMembers } from "@/hooks/use-squad-members";
import { createClient } from "@/lib/supabase/client";

// ora ultimului SOS: pauza de 30 s rămâne și dacă fanul iese din tab și revine
const SOS_AT_KEY = "kru.sosAt";
// după un SOS, butonul se odihnește puțin: un tap din greșeală nu trimite zece mesaje în chat
const SOS_COOLDOWN_MS = 30_000;
const RLS_DENIED = "42501";
// zonele intră pe rând; avatarele squad-ului apar în același val, când vin din DB
const wave = (i: number) => ({ animationDelay: `${Math.round(staggerDelay(i) * 1000)}ms` });
// MotionConfig nu oprește opacitatea: la reduced motion textele se schimbă pe loc
const INSTANT: Transition = { duration: 0 };

export function LiveMap() {
  const profile = useFanProfile();
  const reduce = useReducedMotion();
  const [myZone, setMyZone] = useState<number | null>(null);
  // zona de dinainte, doar pentru animație: prima dată avatarul tău apare (pop), apoi alunecă din zonă în zonă
  const [from, setFrom] = useState<number | null>(null);
  const [sos, setSos] = useState<"idle" | "sending" | "sent" | "error" | "rejoin">("idle");
  const { members, error: membersError } = useSquadMembers(profile?.squadId);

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
    setFrom(myZone);
    setMyZone(i);
    sessionStorage.setItem(ZONE_KEY, String(i));
  }

  if (profile === undefined) return <div className="aspect-4/5 rounded-sheet bg-snow/12" />;

  // harta și SOS-ul sunt ale squad-ului (SOS-ul pleacă în chat): fanul solo n-are pe cine chema
  if (profile === null || !profile.squadId) {
    return (
      <section className="flex animate-rise flex-col gap-3 rounded-card border border-pink p-5">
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
        body: myZone === null ? "SOS: I'm lost. Call me or reply here!" : `SOS: I'm lost near ${ZONES[myZone].name}. Come find me!`,
      });
    if (!error) sessionStorage.setItem(SOS_AT_KEY, String(Date.now()));
    setSos(!error ? "sent" : error.code === RLS_DENIED ? "rejoin" : "error");
  }

  const fade = (t: Transition) => (reduce ? INSTANT : t);
  const label = sos === "sending" ? "Sending SOS…" : sos === "sent" ? "SOS sent" : "I'm lost";
  const failed = sos === "error" || sos === "rejoin";
  const status =
    sos === "sent"
      ? `${profile.squadName ?? "Your squad"} got your SOS in the chat.`
      : sos === "error"
        ? "SOS not sent. Check your connection and tap again."
        : sos === "rejoin"
          ? "SOS not sent: your session ran out. Join again, then tap again."
          : myZone === null
            ? "One tap tells your squad you're lost. Tap your spot on the map first so they know where."
            : `One tap tells your squad you're near ${ZONES[myZone].name}.`;
  // linkul de după SOS urcă la locul lui, nu apare dintr-odată
  const reveal = {
    initial: { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, transition: fade(exit) },
    transition: fade(enter),
  };

  return (
    <>
      <section aria-labelledby="map-title" className="flex flex-col gap-3 rounded-sheet bg-ink p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 id="map-title" className="text-label text-snow/70 uppercase">
            {profile.squadName ?? "Your squad"} on the map
          </h2>
          <span className="text-body-sm text-snow/70">Tap where you are</span>
        </div>
        <ul className="grid grid-cols-2 gap-2">
          {ZONES.map(({ name: zone }, i) => {
            const crew = others.filter((m) => zoneOf(m.id) === i);
            const mine = i === here;
            return (
              <li key={zone} style={wave(i)} className="animate-rise">
                {/* zona ta e cardul lime al ecranului: se aprinde pe loc la tap */}
                <button
                  onClick={() => pickZone(i)}
                  aria-pressed={mine}
                  aria-label={`${zone}${crew.length ? `, ${crew.map((m) => m.handle).join(", ")}` : ""}`}
                  className={`flex h-full min-h-24 w-full flex-col justify-between gap-2 rounded-zone p-3 text-left transition-transform duration-150 ease-out active:scale-97 ${mine ? "bg-lime text-ink" : "bg-snow/12"}`}
                >
                  <span className="text-body font-bold">{zone}</span>
                  <span className="flex min-h-8 -space-x-2">
                    {mine && (
                      // același layoutId în fiecare zonă: avatarul tău alunecă din zona veche în cea nouă
                      <motion.span layoutId="live-me" transition={slow} className="relative z-10 flex">
                        {/* pop-ul stă pe avatar, nu pe span: transformul de layout al lui motion și cel din CSS nu se bat */}
                        <Avatar className={`size-8 ring-2 ring-lime ${from === null ? "animate-pop" : ""}`}>
                          <AvatarFallback className="bg-ink font-bold text-lime">
                            <span className="text-tab">{initials(profile.nickname)}</span>
                          </AvatarFallback>
                        </Avatar>
                        {/* un val pleacă din avatar când ajunge în zonă */}
                        <span aria-hidden className="pointer-events-none absolute inset-0 animate-ripple rounded-full border-2 border-ink motion-reduce:hidden" />
                      </motion.span>
                    )}
                    {crew.map((m) => (
                      <span key={m.id} style={wave(i)} className="flex animate-pop">
                        <Avatar className={`size-8 ring-2 ${mine ? "ring-lime" : "ring-ink"}`}>
                          <AvatarFallback className="bg-snow font-bold text-ink">
                            <span className="text-tab">{initials(m.handle)}</span>
                          </AvatarFallback>
                        </Avatar>
                      </span>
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
          <span className="relative flex">
            {sos === "sent" ? (
              <Check size={20} aria-hidden />
            ) : (
              <Siren size={20} aria-hidden className={sos === "sending" ? "animate-beat" : ""} />
            )}
            {/* SOS-ul a plecat: un val din iconiță */}
            {sos === "sent" && (
              <span aria-hidden className="pointer-events-none absolute -inset-2 animate-ripple rounded-full border-2 border-black motion-reduce:hidden" />
            )}
          </span>
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={label}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8, transition: fade(exit) }}
              transition={fade(enter)}
            >
              {label}
            </motion.span>
          </AnimatePresence>
        </button>
        {/* regiunea live rămâne pe loc; doar textul din ea se schimbă (eroarea dă din cap, restul apare încet) */}
        <p role="status" className={failed ? "text-body font-semibold text-pink" : "text-body text-snow/70"}>
          <span key={status} className={`inline-block ${failed ? "animate-shake" : "animate-fade-in"}`}>
            {status}
          </span>
        </p>
        <AnimatePresence initial={false}>
          {sos === "sent" && (
            <motion.div key="chat" {...reveal}>
              <Link href={`/squads/${profile.squadId}`} className={outlineButton}>
                Open chat
              </Link>
            </motion.div>
          )}
          {sos === "rejoin" && (
            <motion.div key="rejoin" {...reveal}>
              <Link href={`/join/${profile.squadId}`} className={primaryButton}>
                Join again
              </Link>
            </motion.div>
          )}
        </AnimatePresence>
      </section>
    </>
  );
}
