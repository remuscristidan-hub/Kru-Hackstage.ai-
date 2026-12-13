"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion, type Transition } from "motion/react";
import { Flag } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { primaryButton } from "@/components/fan/fan-button";
import { ZONE_KEY, ZONES, zoneOf } from "@/components/fan/festival-zones";
import { initials } from "@/components/fan/initials";
import { MeetSheet } from "@/components/fan/map-meet-sheet";
import { enter, exit, slow, staggerDelay } from "@/components/fan/motion";
import { useFanProfile } from "@/hooks/use-join-squad";
import { useSquadMeetup } from "@/hooks/use-squad-meetup";
import { useSquadMembers } from "@/hooks/use-squad-members";
import drone from "@/nibiru/renders/NIGHT_Drone.png";
import { AiChip } from "@/components/fan/ai-chip";

// zonele apar pe hartă una după alta (CSS, rulează și înainte de JS); avatarele squad-ului, în același val
const pinDelay = (i: number) => `${200 + Math.round(staggerDelay(i) * 1000)}ms`;
// MotionConfig nu oprește opacitatea: la reduced motion steagul și textele apar pe loc
const INSTANT: Transition = { duration: 0 };

// Harta 3D a festivalului: cadrul de dronă din scena Blender, cu zonele și squad-ul tău pe ele.
// Tap pe o zonă = „sunt aici”, aceeași alegere ca pe Live (pentru SOS)
export function FestivalMap({ eventId }: { eventId: string }) {
  const profile = useFanProfile();
  const reduce = useReducedMotion();
  // squad-ul apare doar dacă e la evenimentul ăsta
  const squadId = profile?.eventId === eventId ? profile.squadId : null;
  const { members, error } = useSquadMembers(squadId);
  const { meetup, error: meetupError, setZone } = useSquadMeetup(squadId);
  const [myZone, setMyZone] = useState<number | null>(null);
  // zona de dinainte, doar pentru animație: prima dată avatarul tău apare (pop), apoi alunecă din zonă în zonă
  const [from, setFrom] = useState<number | null>(null);
  // sheet-ul cu zonele: "saving" cât se salvează zona aleasă, "saved" până vedem dacă a mers
  const [sheet, setSheet] = useState<"closed" | "open" | "saving" | "saved">("closed");
  const [picked, setPicked] = useState<string | null>(null);
  const pins = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    const saved = sessionStorage.getItem(ZONE_KEY);
    if (saved !== null && ZONES[Number(saved)]) queueMicrotask(() => setMyZone(Number(saved)));
  }, []);

  function pickZone(i: number) {
    setFrom(myZone);
    setMyZone(i);
    sessionStorage.setItem(ZONE_KEY, String(i));
  }

  // după salvare sheet-ul se închide singur; cu eroare rămâne deschis ("open"), cu mesajul în el.
  // setState în render (React refă randarea pe loc): eroarea e deja în state când ajungem la "saved".
  // "saved" se rezolvă o singură dată: o citire realtime care șterge eroarea mai târziu nu mai închide sheet-ul
  if (sheet === "saved") setSheet(meetupError ? "open" : "closed");
  const sheetOpen = sheet !== "closed";

  // undefined = profilul încă se citește din localStorage: fără mesaje despre squad până atunci
  const loading = profile === undefined;
  const crew = squadId ? (members ?? []).filter((m) => m.id !== profile?.profileId) : [];
  const meetZone = ZONES.find((z) => z.key === meetup?.zone);
  const setBy = meetup?.setBy === profile?.profileId ? "you" : members?.find((m) => m.id === meetup?.setBy)?.handle;
  const fade = (t: Transition) => (reduce ? INSTANT : t);

  function pickMeet(key: string, i: number) {
    if (!profile) return;
    setPicked(key);
    setSheet("saving");
    // harta se derulează la zonă cât se salvează: când se închide sheet-ul, steagul cade sub ochii fanului
    pins.current[i]?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest", inline: "center" });
    // sheet-ul închis de fan cât se salva rămâne închis; eroarea apare atunci sub cardul Meet point
    void setZone(key, profile.profileId).finally(() => setSheet((s) => (s === "saving" ? "saved" : s)));
  }

  return (
    <>
      <section aria-labelledby="site-title" className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="site-title" className="text-label text-snow/70 uppercase">
            {squadId ? `${profile?.squadName ?? "Your squad"} on the site` : "The site"}
          </h2>
          <span className="text-body-sm text-snow/70">Swipe · tap where you are</span>
        </div>
        {/* cadrul e 16:9: pe telefon îl ținem înalt și îl derulăm, altfel zonele ar fi prea mici.
            layoutScroll: avatarul care alunecă între zone ține cont de derulare */}
        <motion.div layoutScroll className="-mx-6 flex overflow-x-auto px-6">
          <div className="relative aspect-video h-96 shrink-0 overflow-hidden rounded-sheet">
            {/* Art. 9.2: randarea e generată AI */}
            <AiChip className="absolute top-3 left-3 z-10" />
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
              const meet = meetZone === zone;
              // tu = lime, punctul de întâlnire = pink; zona ta și cea cu steag stau deasupra celorlalte
              const look = mine
                ? "z-20 border-transparent bg-lime text-ink"
                : meet
                  ? "z-10 border-transparent bg-pink text-black"
                  : "border-pink bg-black text-snow";
              const ring = mine ? "ring-lime" : meet ? "ring-pink" : "ring-black";
              return (
                <button
                  key={zone.name}
                  ref={(el) => {
                    pins.current[i] = el;
                  }}
                  onClick={() => pickZone(i)}
                  aria-pressed={mine}
                  aria-label={`${zone.name}${meet ? ", meet point" : ""}${here.length ? `, ${here.map((m) => m.handle).join(", ")}` : ""}`}
                  className={`absolute flex min-h-11 -translate-x-1/2 -translate-y-1/2 animate-pop items-center gap-2 rounded-full border px-3 text-chip font-semibold whitespace-nowrap transition-transform duration-150 ease-out active:scale-95 ${look}`}
                  style={{ left: `${zone.x}%`, top: `${zone.y}%`, animationDelay: pinDelay(i) }}
                >
                  {/* Momentul ecranului: steagul cade pe zonă și pleacă un val din ea (la fel când îl mută alt membru, prin realtime) */}
                  {meet && <span aria-hidden className="pointer-events-none absolute inset-0 animate-ripple rounded-full border-2 border-pink motion-reduce:hidden" />}
                  <AnimatePresence>
                    {meet && (
                      <motion.span
                        key="flag"
                        aria-hidden
                        initial={{ opacity: 0, y: -24 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.6, transition: fade(exit) }}
                        transition={fade(slow)}
                        className="absolute -top-5 -left-2 flex size-8 items-center justify-center rounded-full bg-lime text-ink ring-2 ring-black"
                      >
                        <Flag size={16} />
                      </motion.span>
                    )}
                  </AnimatePresence>
                  {zone.name}
                  {(mine || here.length > 0) && (
                    <span className="flex -space-x-2">
                      {mine && profile && (
                        // același layoutId în fiecare zonă: avatarul tău alunecă din zona veche în cea nouă
                        <motion.span layoutId="site-me" transition={slow} className="relative z-10 flex">
                          {/* pop-ul stă pe avatar, nu pe span: transformul de layout al lui motion și cel din CSS nu se bat */}
                          <Avatar className={`size-6 ring-2 ring-lime ${from === null ? "animate-pop" : ""}`}>
                            <AvatarFallback className="bg-ink font-bold text-lime">
                              <span className="text-tab">{initials(profile.nickname)}</span>
                            </AvatarFallback>
                          </Avatar>
                          <span aria-hidden className="pointer-events-none absolute inset-0 animate-ripple rounded-full border-2 border-ink motion-reduce:hidden" />
                        </motion.span>
                      )}
                      {here.map((m) => (
                        <span key={m.id} style={{ animationDelay: pinDelay(i) }} className="flex animate-pop">
                          <Avatar className={`size-6 ring-2 ${ring}`}>
                            <AvatarFallback className="bg-snow font-bold text-ink">
                              <span className="text-tab">{initials(m.handle)}</span>
                            </AvatarFallback>
                          </Avatar>
                        </span>
                      ))}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </motion.div>
        <p className="text-body-sm text-snow/70">Spots are illustrative, not live GPS.</p>
        {squadId && profile && (
          <section
            aria-labelledby="meet-title"
            style={{ animationDelay: "200ms" }}
            className="flex animate-rise flex-col gap-4 rounded-card bg-ink p-5"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 id="meet-title" className="text-label text-snow/70 uppercase">
                Meet point
              </h2>
              {meetZone && setBy && <p className="text-body-sm text-snow/70">Set by {setBy}</p>}
            </div>
            {/* regiunea live rămâne pe loc; zona nouă intră peste cea veche */}
            <div aria-live="polite" className="min-h-16">
              <AnimatePresence mode="wait" initial={false}>
                <motion.p
                  key={meetZone?.key ?? (meetup === undefined ? "loading" : "none")}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8, transition: fade(exit) }}
                  transition={fade(enter)}
                  className="flex flex-col gap-1"
                >
                  {meetZone ? (
                    <>
                      <span className="text-body text-snow/70">Meet at</span>
                      <span className="font-display text-display-sm">{meetZone.name}</span>
                    </>
                  ) : meetup === undefined ? (
                    <span className="text-body-lg text-snow/70">Loading…</span>
                  ) : (
                    <>
                      <span className="font-display text-title-sm">No meet point yet.</span>
                      <span className="text-body text-snow/70">Pick one for your squad.</span>
                    </>
                  )}
                </motion.p>
              </AnimatePresence>
            </div>
            <button onClick={() => setSheet("open")} aria-haspopup="dialog" aria-expanded={sheetOpen} className={primaryButton}>
              <Flag size={20} aria-hidden />
              {meetZone ? "Move meet point" : "Set meet point"}
            </button>
            {meetZone && (
              <button
                onClick={() => setZone(null, profile.profileId)}
                className="min-h-11 self-start text-body font-semibold underline transition-transform duration-150 active:scale-97"
              >
                Clear meet point
              </button>
            )}
            {/* cu sheet-ul deschis eroarea stă în el, unde se uită fanul */}
            {meetupError && !sheetOpen && (
              <p key={meetupError} role="alert" className="animate-shake text-body font-semibold text-pink">
                {meetupError}
              </p>
            )}
          </section>
        )}
        {error ? (
          <p role="alert" className="text-body font-semibold text-pink">
            Couldn&apos;t load your crew. Their spots show up when the connection is back.
          </p>
        ) : (
          !loading && !squadId && <p className="animate-fade-in text-body text-snow/70">Join a squad at this event to see your crew on the map.</p>
        )}
      </section>
      {squadId && profile && (
        <MeetSheet
          open={sheetOpen}
          current={meetZone?.key ?? null}
          picked={sheet === "saving" ? picked : null}
          error={sheetOpen ? meetupError : null}
          onPick={pickMeet}
          onClose={() => setSheet("closed")}
        />
      )}
    </>
  );
}
