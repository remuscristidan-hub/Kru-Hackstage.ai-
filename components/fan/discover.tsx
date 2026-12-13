"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useTransform, type MotionValue } from "motion/react";
import { Heart, X, Zap } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { primaryButton } from "@/components/fan/fan-button";
import { initials } from "@/components/fan/initials";
import { kindLabel } from "@/components/fan/event-date";
import { EASE_ENTER, EASE_EXIT, slow } from "@/components/fan/motion";
import { SquadName } from "@/components/fan/squad-name";
import { SquadPreview } from "@/components/fan/squad-preview";

type FeedSquad = { id: string; name: string; maxMembers: number; members: number; faces: string[]; tags: string[] };

// AvatarStack (componente.md): câți membri încap pe card fără să împingă textul pe două rânduri
const FACES = 5;
export type SwipeEvent = { name: string; kind: string; date: string; squads: FeedSquad[] };

const SWIPE_PX = 120;
const FLING_PX = 600;
// cât trebuie să plece cardul de sus ca al doilea să ajungă exact în locul lui (fling-ul merge până la 600)
const RISE_PX = 400;

export function SquadSwipe({ event }: { event: SwipeEvent }) {
  const [index, setIndex] = useState(0);
  // primul card vine din teanc (CSS, merge și înainte de JS); după un swipe, următorul e deja pe loc, deci nu mai vine
  const [deal, setDeal] = useState(true);
  const squad = event.squads[index];

  if (event.squads.length === 0) {
    return (
      <section className="flex flex-col gap-3 rounded-card border border-pink p-5">
        <p className="text-label text-snow/70 uppercase">{event.name}</p>
        <p className="font-display text-title-sm">No squads yet.</p>
        <Link href="/discover" className={primaryButton}>
          See other events
        </Link>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {/* rămâne pe pagină între carduri, ca cititorul de ecran să anunțe squad-ul nou după un swipe.
          Și la final are text: un rând gol și-ar pierde înălțimea, iar cardul de final ar sări în sus */}
      <p aria-live="polite" className="text-label text-snow/70 uppercase tabular-nums">
        {squad ? `Squad ${index + 1} of ${event.squads.length}` : "All squads seen"}
      </p>
      {squad ? (
        <SquadDeck
          key={squad.id}
          event={event}
          squad={squad}
          next={event.squads[index + 1]}
          deal={deal}
          onSkip={() => {
            setDeal(false);
            setIndex((i) => i + 1);
          }}
        />
      ) : (
        // cardul de final are înălțimea teancului: conturul din spatele ultimului squad devine chiar rama lui, deci intră doar textul
        <div className="grid grid-cols-1">
          <DeckSizers event={event} />
          <section className="col-start-1 row-start-1 flex flex-col rounded-card border border-pink p-5">
            <div className="flex flex-1 animate-rise flex-col gap-3">
              <p className="text-label text-snow/70 uppercase">{event.name}</p>
              <p className="font-display text-title-sm">You&apos;ve seen every squad here.</p>
              <button
                onClick={() => {
                  setDeal(true);
                  setIndex(0);
                }}
                className={`mt-auto ${primaryButton}`}
              >
                Start over
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function SquadDeck({
  event,
  squad,
  next,
  deal,
  onSkip,
}: {
  event: SwipeEvent;
  squad: FeedSquad;
  next: FeedSquad | undefined;
  deal: boolean;
  onSkip: () => void;
}) {
  const router = useRouter();
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-200, 200], [-8, 8]);
  const full = squad.maxMembers - squad.members <= 0;
  const [previewOpen, setPreviewOpen] = useState(false);
  const reduceMotion = useReducedMotion();
  // un dublu-tap în timpul animației sărea două squad-uri sau deschidea /join de două ori
  const flinging = useRef(false);
  // un swipe care se termină pe „Join squad” nu trebuie să fie și click
  const dragged = useRef(false);

  // ștampilele urmează degetul: apar de la 24 px și sunt întregi la pragul de swipe
  const joinStamp = useTransform(x, [24, SWIPE_PX], [0, 1]);
  const joinStampScale = useTransform(x, [24, SWIPE_PX], [1.4, 1]);
  const skipStamp = useTransform(x, [-SWIPE_PX, -24], [1, 0]);
  const skipStampScale = useTransform(x, [-SWIPE_PX, -24], [1, 1.4]);
  // butonul din partea spre care tragi crește, ca fanul să vadă ce face swipe-ul
  const skipPull = useTransform(x, [-SWIPE_PX, 0], [1.15, 1]);
  const joinPull = useTransform(x, [0, SWIPE_PX], [1, 1.15]);
  // cât a plecat cardul de sus (0…1): cel din spate urcă în locul lui în același ritm
  const lift = useTransform(x, (v) => Math.min(Math.abs(v) / RISE_PX, 1));

  // aruncă cardul în direcția swipe-ului (ease-exit, duration-slow), apoi: dreapta = join, stânga = următorul
  const fling = (dir: -1 | 1) => {
    if (flinging.current || (dir === 1 && full)) return;
    flinging.current = true;
    animate(x, dir * FLING_PX, { duration: reduceMotion ? 0 : slow.duration, ease: EASE_EXIT }).then(() => {
      if (dir === -1) return onSkip();
      router.push(`/join/${squad.id}`);
      // dacă navigarea întârzie sau pică (offline), cardul revine în loc să lase ecranul fără niciun buton
      setTimeout(() => {
        flinging.current = false;
        animate(x, 0, { duration: reduceMotion ? 0 : slow.duration, ease: EASE_ENTER });
      }, 4000);
    });
  };

  return (
    <div className="flex flex-col gap-4">
      {/* teancul: cardul următor stă în aceeași celulă, sub cel de sus, deci au aceeași înălțime.
          grid-cols-1: coloana are lățimea ecranului; fără ea, cel mai lung cuvânt lărgea toată pagina */}
      <div className="grid grid-cols-1">
        <DeckSizers event={event} />
        <BackCard event={event} squad={next} lift={lift} />
        {/* primul squad vine din teanc; SquadDeck se reface la fiecare squad (key = id) */}
        <div className={`col-start-1 row-start-1 flex flex-col ${deal ? "animate-deal" : ""}`}>
          <motion.section
            drag={reduceMotion ? false : "x"}
            dragSnapToOrigin
            style={{ x, rotate }}
            onDragStart={() => (dragged.current = true)}
            onDragEnd={(_, info) => {
              if (Math.abs(info.offset.x) > SWIPE_PX) fling(info.offset.x > 0 ? 1 : -1);
              setTimeout(() => (dragged.current = false));
            }}
            onClickCapture={(e) => dragged.current && e.preventDefault()}
            // text-black, nu ink: ink pe pink are 4,2:1, sub pragul de 4,5 pentru textul mic
            className="relative flex flex-1 cursor-grab touch-pan-y flex-col gap-3 rounded-card bg-pink p-5 text-black active:cursor-grabbing"
            aria-label={`${squad.name}, ${squad.members} of ${squad.maxMembers} in`}
          >
            <SquadFace
              event={event}
              squad={squad}
              action={
                <Link href={`/join/${squad.id}`} className={primaryButton}>
                  Join squad
                </Link>
              }
            />
            {/* ștampilele sunt doar decor: butoanele de dedesubt au aceleași acțiuni, cu nume */}
            <motion.span
              aria-hidden
              style={{ opacity: joinStamp, scale: joinStampScale }}
              className={`pointer-events-none absolute top-5 left-5 -rotate-6 rounded-sticker px-3 py-1.5 font-display text-title-sm uppercase ${full ? "bg-black text-snow" : "bg-lime text-ink"}`}
            >
              {full ? "Full" : "Join"}
            </motion.span>
            <motion.span
              aria-hidden
              style={{ opacity: skipStamp, scale: skipStampScale }}
              className="pointer-events-none absolute top-5 right-5 rotate-6 rounded-sticker bg-black px-3 py-1.5 font-display text-title-sm text-snow uppercase"
            >
              Skip
            </motion.span>
          </motion.section>
        </div>
      </div>

      {/* IconButton (componente.md): ✕ outline, ⚡ dark cu iconiță lime, ♥ pink. Fac același fling ca swipe-ul */}
      <div className="flex items-end justify-center gap-6">
        <DeckButton label="Skip" name={squad.name} onClick={() => fling(-1)} pull={skipPull} circle="size-16 border border-pink text-snow">
          <X size={26} aria-hidden />
        </DeckButton>
        <DeckButton label="Preview" name={squad.name} onClick={() => setPreviewOpen(true)} circle="size-14 bg-ink text-lime">
          <Zap size={24} aria-hidden className="fill-current" />
        </DeckButton>
        <DeckButton
          label="Join"
          name={squad.name}
          onClick={() => fling(1)}
          disabled={full}
          pull={full ? undefined : joinPull}
          circle="size-16 bg-pink text-black"
        >
          <Heart size={26} aria-hidden className="fill-current" />
        </DeckButton>
      </div>
      {previewOpen && <SquadPreview squadId={squad.id} onClose={() => setPreviewOpen(false)} />}
    </div>
  );
}

// fața cardului, aceeași sus și în spate: când cardul din spate ajunge sus, schimbul nu se vede
function SquadFace({ event, squad, action }: { event: SwipeEvent; squad: FeedSquad; action: React.ReactNode }) {
  const spots = squad.maxMembers - squad.members;
  const full = spots <= 0;
  return (
    <>
      <p className="text-label uppercase">
        {event.date} · {kindLabel(event.kind)}
      </p>
      <SquadName name={squad.name} />
      {squad.faces.length > 0 && (
        // mock: înlocuiește cu components/brand/AvatarStack. Poze reale vin cu conturile (contracte.md, Ghid §6); până atunci inițiale
        <ul aria-label="Members" className="flex">
          {squad.faces.slice(0, FACES).map((handle, i) => (
            <li key={i} className="-ml-2.5 first:ml-0">
              <Avatar className="size-11 ring-2 ring-pink">
                <AvatarFallback className="bg-snow font-bold text-ink">
                  <span aria-hidden>{initials(handle)}</span>
                  <span className="sr-only">{handle}</span>
                </AvatarFallback>
              </Avatar>
            </li>
          ))}
          {squad.faces.length > FACES && (
            <li className="-ml-2.5 flex size-11 items-center justify-center rounded-full bg-black font-bold text-snow ring-2 ring-pink tabular-nums">
              +{squad.faces.length - FACES}
            </li>
          )}
        </ul>
      )}
      <p className="text-body-lg tabular-nums">
        {squad.members} of {squad.maxMembers} in · {full ? "Full" : `${spots} ${spots === 1 ? "spot" : "spots"} open`}
      </p>
      <ul className="flex flex-wrap gap-2">
        {squad.tags.map((tag) => (
          <li key={tag} className="rounded-full border border-black px-3 py-1.5 text-chip">
            {tag}
          </li>
        ))}
      </ul>
      <div className="mt-auto flex flex-col">
        {full ? <p className="text-body font-semibold">This squad is full. Swipe for the next one.</p> : action}
      </div>
    </>
  );
}

// rame invizibile cu toate squad-urile serii, în aceeași celulă: teancul are mereu înălțimea celui mai înalt card
// (numele au 2 sau 3 rânduri), deci la schimbul de carduri nici cardul, nici butoanele de dedesubt nu sar
function DeckSizers({ event }: { event: SwipeEvent }) {
  return (
    <>
      {event.squads.map((s) => (
        <div key={s.id} aria-hidden className="invisible col-start-1 row-start-1 flex flex-col gap-3 p-5">
          <SquadFace event={event} squad={s} action={<span className={primaryButton}>Join squad</span>} />
        </div>
      ))}
    </>
  );
}

// cardul din spate: mai mic, puțin rotit și umbrit cu black; urcă și se aprinde cât pleacă cel de sus.
// E doar imagine (inert, aria-hidden): butonul lui „Join squad” e un span, nu un link
function BackCard({ event, squad, lift }: { event: SwipeEvent; squad: FeedSquad | undefined; lift: MotionValue<number> }) {
  const scale = useTransform(lift, [0, 1], [0.94, 1]);
  const y = useTransform(lift, [0, 1], [16, 0]);
  const rotate = useTransform(lift, [0, 1], [2, 0]);
  const dim = useTransform(lift, [0, 1], [0.5, 0]);

  // ultimul squad: în spate e doar conturul cardului de final („You've seen every squad here”)
  if (!squad) {
    return (
      <motion.div
        aria-hidden
        style={{ scale, y, rotate }}
        className="col-start-1 row-start-1 origin-bottom animate-fade-in rounded-card border border-pink bg-black"
      />
    );
  }

  return (
    <motion.div
      aria-hidden
      inert
      style={{ scale, y, rotate }}
      className="relative col-start-1 row-start-1 flex origin-bottom animate-fade-in flex-col gap-3 overflow-hidden rounded-card bg-pink p-5 text-black"
    >
      <SquadFace event={event} squad={squad} action={<span className={primaryButton}>Join squad</span>} />
      <motion.span style={{ opacity: dim }} className="absolute inset-0 bg-black" />
    </motion.div>
  );
}

function DeckButton({
  label,
  name,
  onClick,
  disabled,
  pull,
  circle,
  children,
}: {
  label: string;
  name: string;
  onClick: () => void;
  disabled?: boolean;
  pull?: MotionValue<number>;
  circle: string;
  children: React.ReactNode;
}) {
  return (
    <button
      aria-label={`${label} ${name}`}
      onClick={onClick}
      disabled={disabled}
      className="flex flex-col items-center gap-1 text-tab text-snow/70 transition-transform duration-150 ease-out active:scale-90 disabled:opacity-40 motion-reduce:active:scale-100"
    >
      <motion.span style={pull ? { scale: pull } : undefined} className={`flex items-center justify-center rounded-full ${circle}`}>
        {children}
      </motion.span>
      {label}
    </button>
  );
}
