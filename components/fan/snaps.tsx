"use client";

import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { outlineButton, primaryButton } from "@/components/fan/fan-button";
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
        <div className="aspect-3/4 w-full rounded-card bg-ink" aria-label="Loading photos" />
      ) : snaps.length === 0 ? (
        <p className="text-body text-snow/70">No photos yet. Take the first one.</p>
      ) : (
        <ul className="flex flex-col gap-6">
          {snaps.map((snap) => (
            <SnapCard key={snap.id} snap={snap} mine={snap.mine ?? snap.profile_id === me} onBroken={onBroken} onDelete={() => remove(snap)} />
          ))}
        </ul>
      )}
    </section>
  );
}

function SnapCard({ snap, mine, onBroken, onDelete }: { snap: Snap; mine: boolean; onBroken: () => void; onDelete: () => void }) {
  // tap pe selfie inversează pozele, ca la BeReal
  const [swapped, setSwapped] = useState(false);
  const big = swapped && snap.front_url ? snap.front_url : snap.back_url;
  const small = swapped ? snap.back_url : snap.front_url;
  const time = new Date(snap.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  return (
    <li className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 truncate text-body">
          <span className="font-semibold">{snap.full_name ?? `@${snap.handle}`}</span>
          {snap.full_name && <span className="text-snow/70"> @{snap.handle}</span>}
          <span className="text-snow/70"> · {time}</span>
        </p>
        {mine && (
          <button onClick={onDelete} aria-label="Delete your photo" className="flex size-11 shrink-0 items-center justify-center rounded-full border border-pink">
            <Trash2 size={18} aria-hidden />
          </button>
        )}
      </div>
      <div className="relative aspect-3/4 w-full overflow-hidden rounded-card bg-ink">
        {/* eslint-disable-next-line @next/next/no-img-element -- link semnat de 10 minute; next/image ar cere remotePatterns în next.config (fișier comun) */}
        <img src={big} alt={`Photo by @${snap.handle}`} onError={onBroken} className="absolute inset-0 size-full object-cover" />
        {small && (
          <button
            onClick={() => setSwapped((s) => !s)}
            aria-label="Swap the photos"
            className="absolute top-3 left-3 aspect-3/4 w-1/4 overflow-hidden rounded-tile border-2 border-black"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- ca mai sus */}
            <img src={small} alt="" onError={onBroken} className="size-full object-cover" />
          </button>
        )}
      </div>
      {snap.caption && <p className="text-body">{snap.caption}</p>}
    </li>
  );
}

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

  return (
    <div className="flex flex-col gap-3">
      <p className="text-label text-snow/70 uppercase" aria-live="polite">
        {phase === "back" ? "Snap · What's around you" : phase === "front" ? "Snap · Now a selfie" : "Snap · Post it"}
      </p>
      <div className="relative aspect-3/4 w-full overflow-hidden rounded-sheet bg-ink">
        {phase === "review" && back ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- blob local */}
            <img src={back.url} alt="Your photo" className="absolute inset-0 size-full object-cover" />
            {front && (
              // eslint-disable-next-line @next/next/no-img-element -- blob local
              <img src={front.url} alt="Your selfie" className="absolute top-3 left-3 aspect-3/4 w-1/4 rounded-tile border-2 border-black object-cover" />
            )}
          </>
        ) : (
          stream && (
            <video
              ref={(el) => {
                video.current = el;
                if (el && el.srcObject !== stream) el.srcObject = stream;
              }}
              autoPlay
              muted
              playsInline
              className={`absolute inset-0 size-full object-cover ${phase === "front" ? "-scale-x-100" : ""}`}
            />
          )
        )}
      </div>
      {phase === "review" && (
        <>
          <label htmlFor="snap-caption" className="text-label uppercase">
            Caption (optional)
          </label>
          <Input
            id="snap-caption"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            maxLength={80}
            className="h-12 rounded-input border-snow bg-snow px-4 text-base text-ink"
          />
        </>
      )}
      {error && (
        <p role="alert" className={ERROR}>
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
        <>
          <button className={primaryButton} onClick={capture} disabled={!stream}>
            {phase === "back" ? "Take photo" : "Take selfie"}
          </button>
          {phase === "front" && (
            <button className={outlineButton} onClick={() => (setError(null), setPhase("review"))}>
              Skip the selfie
            </button>
          )}
        </>
      )}
      <button className="inline-flex min-h-11 items-center justify-center text-body font-semibold underline" onClick={onCancel} disabled={busy}>
        Cancel
      </button>
    </div>
  );
}
