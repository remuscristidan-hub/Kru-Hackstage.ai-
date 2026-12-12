"use client";

import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Camera, Check, Trash2 } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { outlineButton, primaryButton } from "@/components/fan/fan-button";
import { initials } from "@/components/fan/initials";
import { enter, exit, slow, staggerDelay } from "@/components/fan/motion";
import { useMyId } from "@/hooks/use-join-squad";
import { createClient } from "@/lib/supabase/client";

// Pozele în stilul BeReal (contracte.md, Ghid §11 și §12): poza din spate și un selfie mic în colț, oricând,
// doar cu cont. Squad-ul și prietenii au aceeași captură și același feed; diferă rutele, bucket-ul și tabelul.
export type SnapSource = { kind: "squad"; squadId: string } | { kind: "friends" };

type Snap = {
  id: string;
  profile_id: string;
  handle: string;
  full_name?: string | null;
  caption: string | null;
  created_at: string;
  back_url: string;
  front_url: string | null;
  mine?: boolean;
};
type Slot = { path: string; token: string };
type Reserved = { snap_id: string; back: Slot; front: Slot | null };
type Shot = { blob: Blob; url: string };

const ERROR = "text-body font-semibold text-pink";
// ~1080 px pe latura lungă: sub limita de 2 MB a bucket-ului
const LONG_SIDE = 1080;
// radius-tile din kru-mock.css, ca număr: motion corectează colțurile în timpul animației de layout doar pentru px
const TILE = 16;
// selfie-ul mic din colț: aceeași poziție la captură, la previzualizare și pe card
const CORNER = "top-3 left-3 aspect-3/4 w-1/4";
const FULL = "inset-0 size-full";
// la reduced motion, opacitatea și colțurile sar direct la final (MotionConfig oprește doar transform-urile și layout-ul)
const INSTANT = { duration: 0 };
const ms = (seconds: number) => `${Math.round(seconds * 1000)}ms`;

function wiring(source: SnapSource) {
  return source.kind === "squad"
    ? { base: `/api/squads/${source.squadId}/snaps`, bucket: "squad-snaps", table: "squad_snaps", filter: `squad_id=eq.${source.squadId}`, channel: `snaps:${source.squadId}` }
    : { base: "/api/friends/snaps", bucket: "friend-snaps", table: "friend_snaps", filter: undefined, channel: "friend-snaps" };
}

// fără cont (sau cont neterminat), rutele dau 401 / 403 account_required: fanul trece prin fluxul de cont și revine
async function needsAccount(res: Response) {
  if (res.status === 401) return true;
  if (res.status !== 403) return false;
  const { reason } = await res.clone().json().catch(() => ({ reason: null }));
  return reason === "account_required";
}

export function SnapFeed({ source }: { source: SnapSource }) {
  const { base, table, filter, channel } = wiring(source);
  const router = useRouter();
  const me = useMyId();
  const [snaps, setSnaps] = useState<Snap[] | null>(null);
  const [problem, setProblem] = useState<"error" | "not_member" | null>(null);
  const [capturing, setCapturing] = useState(false);
  const loadedAt = useRef(0);
  // răspunsurile întârziate nu suprascriu unul mai nou (o poză ștearsă nu reapare)
  const latest = useRef(0);
  // pozele din prima listă intră pe rând; cele venite după (a ta sau, live, ale altora) se împart din teanc, sus
  const [firstIds, setFirstIds] = useState<Set<string> | null>(null);
  if (snaps && !firstIds) setFirstIds(new Set(snaps.map((s) => s.id)));

  const toAccount = useCallback(
    () => router.replace(`/account?next=${encodeURIComponent(location.pathname + location.search)}` as Route),
    [router],
  );

  const load = useCallback(async () => {
    const n = ++latest.current;
    loadedAt.current = Date.now();
    const res = await fetch(base, { cache: "no-store" }).catch(() => null);
    if (n !== latest.current) return;
    if (!res) return setProblem("error");
    if (await needsAccount(res)) return toAccount();
    if (res.status === 403) return setProblem("not_member");
    if (!res.ok) return setProblem("error");
    const { snaps } = await res.json();
    if (n !== latest.current) return;
    setSnaps(snaps);
    setProblem(null);
  }, [base, toAccount]);

  // INSERT-ul nu are linkuri: la fiecare poză nouă recitim lista. La SUBSCRIBED și la revenirea în aplicație la fel;
  // și când realtime pică (CHANNEL_ERROR, TIMED_OUT), ca feed-ul să apară măcar o dată
  useEffect(() => {
    const supabase = createClient();
    const sub = supabase
      // nume unic la fiecare montare: removeChannel e asincron, iar același nume ar întoarce canalul vechi, deja abonat
      .channel(`${channel}:${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table, ...(filter ? { filter } : {}) }, () => load())
      .subscribe((status) => status !== "CLOSED" && load());
    const onVisible = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      supabase.removeChannel(sub);
    };
  }, [load, channel, table, filter]);

  // linkurile expiră în 10 minute: o poză care nu se mai încarcă cere lista din nou (nu mai des de o dată la 30 s)
  const onBroken = () => Date.now() - loadedAt.current > 30_000 && load();

  async function remove(snap: Snap) {
    if (!window.confirm("Delete this photo? It can't be undone.")) return;
    const res = await fetch(`${base}/${snap.id}`, { method: "DELETE" }).catch(() => null);
    if (res?.ok) setSnaps((list) => list?.filter((s) => s.id !== snap.id) ?? null);
    else window.alert("Couldn't delete the photo. Try again.");
  }

  if (problem === "not_member") return <p className="text-body text-snow/70">Only squad members see the squad&apos;s photos.</p>;

  // cardurile alunecă la locul nou doar când se schimbă lista (o poză nouă sus, una ștearsă), nu la fiecare randare
  const order = snaps?.map((s) => s.id).join() ?? "";

  return (
    <section aria-label="Photos" className="flex flex-col gap-4">
      {capturing ? (
        <SnapCapture source={source} onDone={() => (setCapturing(false), load())} onCancel={() => setCapturing(false)} onAccount={toAccount} />
      ) : (
        <button className={primaryButton} onClick={() => setCapturing(true)}>
          <Camera size={20} aria-hidden /> Snap
        </button>
      )}

      {problem === "error" ? (
        <>
          <p role="alert" className={ERROR}>
            Couldn&apos;t load the photos.
          </p>
          <button className={outlineButton} onClick={load}>
            Try again
          </button>
        </>
      ) : snaps === null ? (
        // schelet cu forma cardului: avatarul, numele și poza
        <div className="flex flex-col gap-3" aria-label="Loading photos">
          <div className="flex items-center gap-3">
            <span className="size-8 rounded-full bg-ink" />
            <span className="h-4 w-32 rounded-full bg-ink" />
          </div>
          <div className="aspect-3/4 w-full rounded-card bg-ink" />
        </div>
      ) : snaps.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-card border-2 border-dashed border-snow/20 px-6 py-10 text-center">
          <Camera size={26} aria-hidden className="text-snow/70" />
          <p className="text-body text-snow/70">No photos yet. Take the first one.</p>
        </div>
      ) : (
        // popLayout: o poză ștearsă iese din flux și cele de sub ea urcă în locul ei (layout)
        <ul className="relative flex flex-col gap-6">
          <AnimatePresence mode="popLayout" initial={false}>
            {snaps.map((snap, i) => (
              <SnapCard
                key={snap.id}
                snap={snap}
                mine={snap.mine ?? snap.profile_id === me}
                order={order}
                entry={firstIds?.has(snap.id) ? i : "deal"}
                onBroken={onBroken}
                onDelete={() => remove(snap)}
              />
            ))}
          </AnimatePresence>
        </ul>
      )}
    </section>
  );
}

function SnapCard({
  ref,
  snap,
  mine,
  order,
  entry,
  onBroken,
  onDelete,
}: {
  ref?: React.Ref<HTMLLIElement>;
  snap: Snap;
  mine: boolean;
  order: string;
  entry: number | "deal";
  onBroken: () => void;
  onDelete: () => void;
}) {
  // tap pe selfie inversează pozele, ca la BeReal
  const [swapped, setSwapped] = useState(false);
  // intrarea se alege o dată, la montare: un card nu reintră când vine altă poză peste el
  const [intro] = useState(() =>
    entry === "deal" ? { className: "animate-deal" } : { className: "animate-rise", style: { animationDelay: ms(staggerDelay(entry)) } },
  );
  const reduce = useReducedMotion();
  // selfie-ul ajunge mare doar dacă există
  const frontBig = swapped && !!snap.front_url;
  const time = new Date(snap.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  return (
    <motion.li
      ref={ref}
      layout="position"
      layoutDependency={order}
      transition={enter}
      exit={{ opacity: 0, scale: 0.96, transition: reduce ? INSTANT : exit }}
    >
      {/* intrarea e pe div, nu pe li: transform-ul de layout al li-ului rămâne al lui motion */}
      <div style={intro.style} className={`flex flex-col gap-3 ${intro.className}`}>
        <div className="flex items-center gap-3">
          <Avatar className="size-8">
            <AvatarFallback className="bg-snow font-bold text-ink">{initials(snap.full_name ?? snap.handle)}</AvatarFallback>
          </Avatar>
          <p className="min-w-0 flex-1 truncate text-body">
            <span className="font-semibold">{snap.full_name ?? `@${snap.handle}`}</span>
            {snap.full_name && <span className="text-snow/70"> @{snap.handle}</span>}
          </p>
          {mine && (
            <button
              onClick={onDelete}
              aria-label="Delete your photo"
              className="flex size-11 shrink-0 items-center justify-center rounded-full border border-pink transition-transform duration-150 ease-out active:scale-90 motion-reduce:active:scale-100"
            >
              <Trash2 size={18} aria-hidden />
            </button>
          )}
        </div>

        {/* Inversarea: aceleași două imagini își schimbă locul (layout). Cea care devine mică trece deasupra și se strânge
            în colț, cea mare crește sub ea; rama neagră stă fixă în colț, ca țintă (o ramă pe poză s-ar îngroșa la scalare) */}
        <div className="relative isolate aspect-3/4 w-full overflow-hidden rounded-card bg-ink">
          <SnapImage src={snap.back_url} alt={frontBig ? "" : `Photo by @${snap.handle}`} big={!frontBig} dep={swapped} onError={onBroken} />
          {snap.front_url && (
            <SnapImage src={snap.front_url} alt={frontBig ? `Photo by @${snap.handle}` : ""} big={frontBig} dep={swapped} onError={onBroken} />
          )}
          {snap.front_url && (
            <button
              onClick={() => setSwapped((s) => !s)}
              aria-label="Swap the photos"
              className={`absolute z-20 ${CORNER} rounded-tile border-2 border-black`}
            />
          )}
          {/* ora, ca pe o poză de cameră */}
          <span className="absolute bottom-3 left-3 z-10 rounded-full bg-black/60 px-3 py-1.5 text-chip tabular-nums">{time}</span>
        </div>

        {snap.caption && <p className="text-body">{snap.caption}</p>}
      </div>
    </motion.li>
  );
}

// O poză din cadru: mare (tot cadrul) sau mică (colțul). Fără next/image: în feed e link semnat de 10 minute
// (next/image ar cere remotePatterns în next.config, fișier comun), la captură e blob local.
// dep: animația de layout rulează doar când se schimbă el (inversarea, faza capturii), nu când se mută cardul în listă
function SnapImage({
  src,
  alt,
  big,
  dep,
  layoutId,
  onError,
}: {
  src: string;
  alt: string;
  big: boolean;
  dep: unknown;
  layoutId?: string;
  onError?: () => void;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.img
      src={src}
      alt={alt}
      onError={onError}
      layout
      layoutId={layoutId}
      layoutDependency={dep}
      initial={false}
      animate={{ borderRadius: big ? 0 : TILE }}
      transition={reduce ? INSTANT : slow}
      className={`absolute object-cover ${big ? FULL : `z-10 ${CORNER}`}`}
    />
  );
}

const TITLE = { back: "What's around you", front: "Now a selfie", review: "Post it" } as const;
const STEPS = ["Photo", "Selfie", "Post"];

// iPhone-ul nu pornește două camere deodată: întâi cea din spate, apoi selfie-ul (sau sare peste el)
function SnapCapture({ source, onDone, onCancel, onAccount }: { source: SnapSource; onDone: () => void; onCancel: () => void; onAccount: () => void }) {
  const { base, bucket } = wiring(source);
  const [phase, setPhase] = useState<"back" | "front" | "review">("back");
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [back, setBack] = useState<Shot | null>(null);
  const [front, setFront] = useState<Shot | null>(null);
  const [caption, setCaption] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // blițul: la fiecare poză un strat snow nou peste cadru (key nou = animație nouă)
  const [flash, setFlash] = useState(0);
  // layoutId-urile sunt ale acestei capturi, nu se leagă de altă captură sau de alt card
  const uid = useId();
  const video = useRef<HTMLVideoElement | null>(null);
  // un retry folosește aceeași poză rezervată (același snap_id), nu face alta
  const reserved = useRef<Reserved | null>(null);
  const unsupported = !navigator.mediaDevices?.getUserMedia;

  useEffect(() => {
    if (phase === "review" || unsupported) return;
    let active = true;
    let media: MediaStream | null = null;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: phase === "back" ? "environment" : "user" }, audio: false })
      .then((m) => {
        if (!active) return m.getTracks().forEach((t) => t.stop());
        media = m;
        setStream(m);
      })
      .catch(() => active && setError("Camera is blocked. Allow camera access in your browser settings, then try again."));
    return () => {
      active = false;
      media?.getTracks().forEach((t) => t.stop());
      setStream(null);
    };
  }, [phase, unsupported]);

  // pozele locale nu rămân în memorie după ce pleacă fanul
  useEffect(() => () => void (back && URL.revokeObjectURL(back.url)), [back]);
  useEffect(() => () => void (front && URL.revokeObjectURL(front.url)), [front]);

  function capture() {
    const el = video.current;
    const ctx = document.createElement("canvas").getContext("2d");
    if (!el?.videoWidth || !ctx) return setError("The camera isn't ready yet. Try again.");
    setFlash((n) => n + 1);
    const scale = Math.min(1, LONG_SIDE / Math.max(el.videoWidth, el.videoHeight));
    ctx.canvas.width = Math.round(el.videoWidth * scale);
    ctx.canvas.height = Math.round(el.videoHeight * scale);
    if (phase === "front") {
      // selfie-ul în oglindă, cum s-a văzut în preview
      ctx.translate(ctx.canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(el, 0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.canvas.toBlob(
      (blob) => {
        if (!blob) return setError("Couldn't take the photo. Try again.");
        const shot = { blob, url: URL.createObjectURL(blob) };
        setError(null);
        if (phase === "back") {
          setBack(shot);
          setPhase("front");
        } else {
          setFront(shot);
          setPhase("review");
        }
      },
      "image/jpeg",
      0.8,
    );
  }

  function retake() {
    reserved.current = null;
    setError(null);
    setBack(null);
    setFront(null);
    setPhase("back");
  }

  async function post() {
    if (!back) return;
    setBusy(true);
    setError(null);
    try {
      if (!reserved.current) {
        const res = await fetch(base, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ front: !!front }) });
        if (await needsAccount(res)) return onAccount();
        if (!res.ok) throw new Error(`POST ${base} ${res.status}`);
        reserved.current = await res.json();
      }
      const { snap_id, back: backSlot, front: frontSlot } = reserved.current!;
      const storage = createClient().storage.from(bucket);
      const uploads = [storage.uploadToSignedUrl(backSlot.path, backSlot.token, back.blob, { contentType: "image/jpeg" })];
      if (front && frontSlot) uploads.push(storage.uploadToSignedUrl(frontSlot.path, frontSlot.token, front.blob, { contentType: "image/jpeg" }));
      for (const { error: uploadError } of await Promise.all(uploads)) if (uploadError) throw uploadError;
      const text = caption.trim();
      const res = await fetch(`${base}/${snap_id}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(text ? { caption: text } : {}),
      });
      if (!res.ok) throw new Error(`publish ${res.status}`);
      onDone();
    } catch (err) {
      console.error("snap failed", err);
      setError("Photo not posted. Check your connection and try again.");
      setBusy(false);
    }
  }

  if (unsupported) {
    return (
      <>
        <p role="alert" className={ERROR}>
          This browser can&apos;t use the camera. Open the link in Safari or Chrome.
        </p>
        <button className={outlineButton} onClick={onCancel}>
          Cancel
        </button>
      </>
    );
  }

  const live = phase !== "review";
  const step = phase === "back" ? 0 : phase === "front" ? 1 : 2;

  return (
    <div className="flex animate-rise flex-col gap-3">
      <SnapSteps uid={uid} step={step} skipped={phase === "review" && !front} />
      <p className="font-display text-title-sm" aria-live="polite">
        <span className="sr-only">Snap · </span>
        <span key={phase} className="inline-block animate-rise">
          {TITLE[phase]}
        </span>
      </p>

      {/* Momentul pozei. Fiecare cadru are blițul lui; poza din spate se strânge din cadru în colț (layoutId de la video),
          camera trece pe selfie, iar la final poza din spate crește înapoi și selfie-ul cade în colțul lui */}
      <div className="relative isolate aspect-3/4 w-full overflow-hidden rounded-sheet bg-ink">
        {live && !stream && (
          <span aria-hidden className="absolute inset-0 flex items-center justify-center text-snow/40">
            <Camera size={26} />
          </span>
        )}
        {live && stream && (
          <motion.video
            key={phase}
            layoutId={`${uid}-${phase}`}
            layoutDependency={phase}
            ref={(el) => {
              video.current = el;
              if (el && el.srcObject !== stream) el.srcObject = stream;
            }}
            autoPlay
            muted
            playsInline
            className={`absolute ${FULL} object-cover ${phase === "front" ? "-scale-x-100" : ""}`}
          />
        )}
        {back && <SnapImage layoutId={`${uid}-back`} src={back.url} alt={live ? "" : "Your photo"} big={!live} dep={phase} />}
        {!live && front && <SnapImage layoutId={`${uid}-front`} src={front.url} alt="Your selfie" big={false} dep={phase} />}
        {/* rama neagră a pozei mici: fixă, poza aterizează în ea */}
        {(live ? back : front) && (
          <span key={phase} aria-hidden className={`pointer-events-none absolute z-20 ${CORNER} animate-fade-in rounded-tile border-2 border-black`} />
        )}
        {/* rounded-[20px]: cadrul punctat din specificația Viewfinder (componente.md) */}
        {live && stream && (
          <span aria-hidden className="pointer-events-none absolute inset-4 animate-fade-in rounded-[20px] border-2 border-dashed border-lime" />
        )}
        {live && (
          <button
            onClick={capture}
            disabled={!stream}
            aria-label={phase === "back" ? "Take photo" : "Take selfie"}
            className="group absolute inset-x-0 bottom-6 z-30 mx-auto flex size-21 items-center justify-center rounded-full border-4 border-snow disabled:opacity-60"
          >
            <span className="size-16 rounded-full bg-snow transition-transform duration-150 ease-out group-active:scale-90 motion-reduce:group-active:scale-100" />
          </button>
        )}
        {/* opacity-0: fără animație (reduced motion) stratul nu acoperă poza */}
        {flash > 0 && <span key={flash} aria-hidden className="pointer-events-none absolute inset-0 z-40 animate-flash bg-snow opacity-0" />}
      </div>

      {phase === "review" && (
        <div className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor="snap-caption" className="text-label text-snow/70 uppercase">
              Caption (optional)
            </label>
            <span aria-hidden className="text-body-sm text-snow/70 tabular-nums">
              {caption.length}/80
            </span>
          </div>
          <Input
            id="snap-caption"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            maxLength={80}
            className="h-12 rounded-input border-snow/20 bg-ink px-4 text-base text-snow placeholder:text-snow/70"
          />
        </div>
      )}
      {error && (
        // key: un mesaj nou pe același element repornește tremuratul
        <p key={error} role="alert" className={`${ERROR} animate-shake`}>
          {error}
        </p>
      )}
      {phase === "review" ? (
        <>
          <button className={primaryButton} onClick={post} disabled={busy}>
            {busy ? "Posting…" : "Post"}
          </button>
          <button className={outlineButton} onClick={retake} disabled={busy}>
            Retake
          </button>
        </>
      ) : (
        phase === "front" && (
          <button className={outlineButton} onClick={() => (setError(null), setPhase("review"))}>
            Skip the selfie
          </button>
        )
      )}
      <button className="inline-flex min-h-11 items-center justify-center text-body font-semibold underline" onClick={onCancel} disabled={busy}>
        Cancel
      </button>
    </div>
  );
}

// pașii capturii, doar pentru ochi (titlul de sub ei îi anunță): pastila lime trece la pasul următor,
// iar pasul făcut primește o bifă (selfie-ul sărit rămâne cu cifra)
function SnapSteps({ uid, step, skipped }: { uid: string; step: number; skipped: boolean }) {
  return (
    <ol aria-hidden className="grid grid-cols-3 gap-1 rounded-full border border-snow/20 p-1">
      {STEPS.map((label, i) => {
        const on = i === step;
        const done = i < step && !(i === 1 && skipped);
        return (
          <li
            key={label}
            className={`relative flex items-center justify-center gap-1.5 rounded-full py-2 text-chip transition-colors duration-250 ${on ? "text-ink" : done ? "text-snow" : "text-snow/70"}`}
          >
            {on && <motion.span layoutId={`${uid}-step`} className="absolute inset-0 rounded-full bg-lime" transition={enter} />}
            <span className="relative flex size-4 items-center justify-center tabular-nums">
              {done ? <Check size={14} className="animate-pop" /> : i + 1}
            </span>
            <span className="relative">{label}</span>
          </li>
        );
      })}
    </ol>
  );
}
