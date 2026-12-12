"use client";

import { useEffect, useRef, useState } from "react";
import { Download, FastForward } from "lucide-react";
import { outlineButton, primaryButton } from "@/components/fan/fan-button";
import { artistPost, PinNeeded, type DropEdit, type StagePhase } from "@/hooks/use-drop-stage";
import { createClient } from "@/lib/supabase/client";

type StageProps = {
  phase: StagePhase;
  secondsLeft: number;
  collected: number;
  clips: number;
  edit: DropEdit | null;
  dropId: string | null;
  endError: boolean;
  onRetryEnd: () => void;
  onPinNeeded: () => void;
};

const clipsLabel = (n: number) => `${n} ${n === 1 ? "clip" : "clips"}`;

// ce aude un cititor de ecran: o propoziție pe fază, nu fiecare secundă
const STATUS: Record<StagePhase, string> = {
  idle: "Waiting for the DROP.",
  countdown: "The DROP is starting.",
  recording: "Every phone is filming.",
  collecting: "Clips are coming in.",
  editing: "AI edit in progress.",
  ready: "The AI edit is ready to post.",
  failed: "The AI edit didn't finish.",
};

// DropStage (componente.md): ce vede juriul pe proiector. Se citește de la 10 m, deci cifre mari și puține cuvinte
export function DropStage({ phase, secondsLeft, collected, clips, edit, dropId, endError, onRetryEnd, onPinNeeded }: StageProps) {
  return (
    <section aria-labelledby="stage-title" className="flex min-h-96 flex-col gap-6 overflow-hidden rounded-sheet bg-ink p-6">
      <p role="status" className="sr-only">
        {STATUS[phase]}
      </p>
      {phase === "ready" && edit?.videoPath ? (
        <ReadyToPost edit={edit} videoPath={edit.videoPath} dropId={dropId} onPinNeeded={onPinNeeded} />
      ) : (
        <div className="flex flex-1 flex-col justify-center gap-4">
          {phase === "idle" && (
            <>
              <h2 id="stage-title" className="text-label text-snow/70 uppercase">
                DROP stage
              </h2>
              <p className="font-display text-display-md">Ready when the crowd is.</p>
              <p className="max-w-md text-body-lg text-snow/70">
                Press DROP. Every phone films the same 15 seconds, then the AI cuts them into one clip.
              </p>
            </>
          )}

          {phase === "countdown" && (
            <>
              <h2 id="stage-title" className="text-label text-snow/70 uppercase">
                Starting in
              </h2>
              <p aria-hidden className="font-display text-display-2xl text-lime tabular-nums">
                {secondsLeft}
              </p>
              <p className="font-display text-title">Phones up.</p>
            </>
          )}

          {phase === "recording" && (
            <>
              <h2 id="stage-title" className="flex items-center gap-2 self-start rounded-full bg-pink px-3.5 py-2 text-chip font-bold text-black">
                <span aria-hidden className="size-2 rounded-full bg-black motion-safe:animate-pulse" />
                REC
              </h2>
              <p aria-hidden className="font-display text-display-2xl text-lime tabular-nums">
                {secondsLeft}
              </p>
              <p className="font-display text-title">Every phone is filming.</p>
            </>
          )}

          {(phase === "collecting" || phase === "editing") && (
            <>
              <h2 id="stage-title" className="text-label text-snow/70 uppercase">
                {phase === "collecting" ? "Clips in" : "AI edit in progress"}
              </h2>
              <p className="font-display text-display-xl text-lime tabular-nums">{clips}</p>
              <p className="font-display text-title">
                {phase === "collecting" ? "Phones are sending their clips." : `The AI is cutting ${clipsLabel(clips)} into one.`}
              </p>
              {/* ProgressBar (componente.md): 8 px, pista snow pe închis, umplerea lime */}
              <div className="h-2 overflow-hidden rounded-sticker bg-snow/12">
                {phase === "collecting" ? (
                  <div className="h-full rounded-sticker bg-lime" style={{ width: `${Math.round(collected * 100)}%` }} />
                ) : (
                  <div className="h-full w-full rounded-sticker bg-lime motion-safe:animate-pulse" />
                )}
              </div>
              {endError && (
                <div role="alert" className="flex flex-col gap-3">
                  <p className="text-body-lg font-semibold text-pink">Couldn&apos;t close the DROP for the AI.</p>
                  <button type="button" onClick={onRetryEnd} className={primaryButton}>
                    Try again
                  </button>
                </div>
              )}
            </>
          )}

          {(phase === "failed" || (phase === "ready" && !edit?.videoPath)) && (
            <>
              <h2 id="stage-title" className="text-label text-snow/70 uppercase">
                AI edit
              </h2>
              <p className="font-display text-display-md">The edit didn&apos;t finish.</p>
              <p className="text-body-lg text-snow/70">
                {clipsLabel(clips)} saved. Press DROP for a new one.
              </p>
            </>
          )}
        </div>
      )}
    </section>
  );
}

// pasul 8: „Ready to post”, video-ul, caption și hashtags (fără „#” în DB, îl pune UI-ul)
function ReadyToPost({
  edit,
  videoPath,
  dropId,
  onPinNeeded,
}: {
  edit: DropEdit;
  videoPath: string;
  dropId: string | null;
  onPinNeeded: () => void;
}) {
  const bucket = createClient().storage.from("drop-edits");
  const url = bucket.getPublicUrl(videoPath).data.publicUrl;
  const downloadUrl = bucket.getPublicUrl(videoPath, { download: "kru-drop.mp4" }).data.publicUrl;
  const text = [edit.caption, ...edit.hashtags.map((h) => `#${h}`)].filter(Boolean).join(" ");
  const [copied, setCopied] = useState<boolean | null>(null);
  const video = useRef<HTMLVideoElement>(null);

  // cu sunet dacă browserul lasă (artistul tocmai a apăsat DROP); altfel pornește mut și are controale
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    v.muted = false;
    v.play().catch(() => {
      v.muted = true;
      v.play().catch(() => {});
    });
  }, [url]);

  useEffect(() => {
    if (copied === null) return;
    const id = setTimeout(() => setCopied(null), 2000);
    return () => clearTimeout(id);
  }, [copied]);

  const copy = () =>
    navigator.clipboard.writeText(text).then(
      () => setCopied(true),
      () => setCopied(false),
    );

  return (
    <div className="flex flex-1 gap-6">
      {/* montajul AI iese 1080×1920 (scripts/ai/kru_edit.py) */}
      <video
        ref={video}
        src={url}
        controls
        loop
        playsInline
        className="aspect-9/16 basis-2/5 self-start rounded-tile bg-black object-cover"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto">
        {/* Art. 9.2: conținutul generat de AI are eticheta „AI edit” */}
        <span className="-rotate-4 self-start rounded-sticker bg-lime px-3 py-1.5 text-chip font-bold text-ink">AI edit</span>
        <h2 id="stage-title" className="font-display text-title">
          Ready to post
        </h2>
        {edit.caption && <p className="text-body-lg">{edit.caption}</p>}
        {edit.hashtags.length > 0 && (
          <p className="text-body-lg font-bold break-words text-lime">{edit.hashtags.map((h) => `#${h}`).join(" ")}</p>
        )}
        <div className="mt-auto flex flex-col gap-3">
          {text && (
            <button type="button" onClick={copy} className={primaryButton}>
              {copied ? "Copied" : "Copy post text"}
            </button>
          )}
          {copied === false && (
            <p role="alert" className="text-body font-semibold text-pink">
              Couldn&apos;t copy. Select the text above.
            </p>
          )}
          <a href={downloadUrl} download="kru-drop.mp4" className={outlineButton}>
            <Download size={20} aria-hidden />
            Download
          </a>
          {dropId && <UnlockMemories dropId={dropId} onPinNeeded={onPinNeeded} />}
        </div>
      </div>
    </div>
  );
}

// Doar pentru demo (contracte.md, Ghid §8): memories se deschid la 21 de zile după DROP; butonul le deschide acum.
// Serverul răspunde 404 când KRU_DEMO_UNLOCK nu e pornit: atunci butonul dispare
function UnlockMemories({ dropId, onPinNeeded }: { dropId: string; onPinNeeded: () => void }) {
  const [state, setState] = useState<"idle" | "busy" | "error" | "off">("idle");
  const [unlocked, setUnlocked] = useState<number | null>(null);

  async function unlock() {
    setState("busy");
    try {
      const res = await artistPost(`/api/drops/${dropId}/memories/unlock`, { signal: AbortSignal.timeout(10_000) });
      if (res.status === 404) return setState("off");
      if (!res.ok) throw new Error(`unlock ${res.status}`);
      const body: { unlocked: number } = await res.json();
      setUnlocked(body.unlocked);
      setState("idle");
    } catch (err) {
      // câmpul de PIN apare lângă DROP; după el, butonul se apasă din nou
      if (err instanceof PinNeeded) onPinNeeded();
      setState("error");
    }
  }

  if (state === "off") return <p className="text-body text-snow/70">Demo unlock is off on this server.</p>;

  return (
    <>
      <button type="button" onClick={unlock} disabled={state === "busy"} className={outlineButton}>
        <FastForward size={20} aria-hidden />
        {state === "busy" ? "Unlocking…" : "Jump 21 days"}
      </button>
      <p role="status" className="text-body text-snow/70">
        {unlocked === null ? "" : unlocked > 0 ? `${unlocked} memories unlocked on fans' phones.` : "Memories are already unlocked."}
      </p>
      {state === "error" && (
        <p role="alert" className="text-body font-semibold text-pink">
          Couldn&apos;t unlock the memories. Press again.
        </p>
      )}
    </>
  );
}
