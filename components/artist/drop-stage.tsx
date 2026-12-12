"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useAnimate, useReducedMotion } from "motion/react";
import { Download, FastForward } from "lucide-react";
import { CopyPost } from "@/components/artist/copy-post";
import { FloatBump } from "@/components/artist/float-bump";
import { CountUp } from "@/components/fan/count-up";
import { outlineButton, primaryButton } from "@/components/fan/fan-button";
import { enter, exit, slow, staggerDelay } from "@/components/fan/motion";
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
  // un panou pe etapă. Countdown și filmarea au același panou: „1” → „15” se schimbă pe loc, sub bliț, fără pauza de ieșire.
  // collecting și editing la fel, ca cifra clipurilor să nu se reia de la capăt
  const panel =
    phase === "ready" && edit?.videoPath
      ? "ready"
      : phase === "countdown" || phase === "recording"
        ? "clock"
        : phase === "collecting" || phase === "editing"
          ? "clips"
          : phase === "ready"
            ? "failed"
            : phase;
  const clock = panel === "clock";

  return (
    <section aria-labelledby="stage-title" className="relative flex min-h-96 flex-col overflow-hidden rounded-sheet bg-ink p-6">
      <p role="status" className="sr-only">
        {STATUS[phase]}
      </p>
      {/* etapele se schimbă una după alta (wait): cea veche iese în 150 ms, cea nouă intră */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={panel}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8, transition: exit }}
          transition={enter}
          className="flex flex-1 flex-col"
        >
          {phase === "ready" && edit?.videoPath ? (
            <ReadyToPost edit={edit} videoPath={edit.videoPath} dropId={dropId} onPinNeeded={onPinNeeded} />
          ) : (
            <div className={`flex flex-1 flex-col justify-center gap-4 ${clock ? "items-center text-center" : ""}`}>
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

              {/* cifra cade pe ecran în fiecare secundă (key nou), în aceeași secundă cu telefoanele */}
              {phase === "countdown" && (
                <>
                  <h2 id="stage-title" className="text-label text-snow/70 uppercase">
                    Starting in
                  </h2>
                  <p key={secondsLeft} aria-hidden className="animate-count-in font-display text-display-2xl text-lime tabular-nums">
                    {secondsLeft}
                  </p>
                  <p className="font-display text-title">Phones up.</p>
                </>
              )}

              {phase === "recording" && (
                <>
                  <h2 id="stage-title" className="flex animate-pop items-center gap-2 rounded-full bg-pink px-3.5 py-2 text-chip font-bold text-black">
                    <span aria-hidden className="size-2 animate-beat rounded-full bg-black" />
                    REC
                  </h2>
                  <p key={secondsLeft} aria-hidden className="animate-count-in font-display text-display-2xl text-lime tabular-nums">
                    {secondsLeft}
                  </p>
                  <p className="font-display text-title">Every phone is filming.</p>
                </>
              )}

              {(phase === "collecting" || phase === "editing") && (
                <>
                  <h2 key={phase} id="stage-title" className="animate-fade-in text-label text-snow/70 uppercase">
                    {phase === "collecting" ? "Clips in" : "AI edit in progress"}
                  </h2>
                  <ClipCounter clips={clips} />
                  <p key={`${phase}-line`} className="animate-fade-in font-display text-title">
                    {phase === "collecting" ? "Phones are sending their clips." : `The AI is cutting ${clipsLabel(clips)} into one.`}
                  </p>
                  {/* ProgressBar (componente.md): 8 px, pista snow pe închis, umplerea lime. scaleX, nu width */}
                  {phase === "collecting" ? (
                    <div className="h-2 overflow-hidden rounded-sticker bg-snow/12">
                      <div
                        className="h-full origin-left bg-lime transition-transform duration-250 ease-enter"
                        style={{ transform: `scaleX(${collected})` }}
                      />
                    </div>
                  ) : (
                    <ScanBar />
                  )}
                  {endError && (
                    <div role="alert" className="flex animate-rise flex-col gap-3">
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
        </motion.div>
      </AnimatePresence>
      {/* blițul de la începutul filmării, o singură dată: toate telefoanele pornesc camera acum.
          opacity-0: fără animație (reduced motion) stratul rămâne invizibil */}
      {phase === "recording" && <span aria-hidden className="pointer-events-none absolute inset-0 z-10 animate-flash bg-snow opacity-0" />}
    </section>
  );
}

// „Clips in”: cifra urcă la fiecare clip nou, sare puțin și lasă un „+1” care se stinge
function ClipCounter({ clips }: { clips: number }) {
  const [scope, animate] = useAnimate<HTMLParagraphElement>();
  // animate() imperativ nu vede MotionConfig, deci reduced motion se verifică aici
  const reduce = useReducedMotion();
  // sare doar când cifra crește: la montare (sau la o montare nouă) cu clipuri deja numărate stă pe loc
  const prev = useRef(clips);

  useEffect(() => {
    const rose = clips > prev.current;
    prev.current = clips;
    if (reduce || !rose) return;
    animate(scope.current, { scale: [1.12, 1] }, slow);
  }, [clips, reduce, animate, scope]);

  return (
    <p ref={scope} className="relative origin-left self-start font-display text-display-xl text-lime">
      <CountUp value={clips} from={0} />
      <FloatBump value={clips} className="top-0 left-full ml-2 text-display-sm" />
    </p>
  );
}

// „AI edit in progress”: bara se umple și se stinge în ritmul pulse-ului DROP (animate-scan, în CSS ca să rămână pe tokens).
// Fără animație (reduced motion sau înainte să existe clasa) bara stă plină, fără mișcare
function ScanBar() {
  return (
    <div className="h-2 overflow-hidden rounded-sticker bg-snow/12">
      <div className="h-full origin-left animate-scan bg-lime" />
    </div>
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

  // video-ul crește pe scenă, apoi textul vine rând cu rând, după el
  const after = (i: number) => ({ animationDelay: `${150 + staggerDelay(i) * 1000}ms` });

  return (
    <div className="flex flex-1 gap-6">
      {/* montajul AI iese 1080×1920 (scripts/ai/kru_edit.py) */}
      <motion.video
        ref={video}
        src={url}
        controls
        loop
        playsInline
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={slow}
        className="aspect-9/16 min-w-0 basis-2/5 self-start rounded-tile bg-black object-cover"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto">
        {/* Art. 9.2: conținutul generat de AI are eticheta „AI edit”; se lipește pe scenă ca un sticker */}
        <span style={after(0)} className="-rotate-4 animate-stamp self-start rounded-sticker bg-lime px-3 py-1.5 text-chip font-bold text-ink">
          AI edit
        </span>
        <h2 id="stage-title" style={after(1)} className="animate-rise font-display text-title">
          Ready to post
        </h2>
        {edit.caption && (
          <p style={after(2)} className="animate-rise text-body-lg">
            {edit.caption}
          </p>
        )}
        {edit.hashtags.length > 0 && (
          <p className="flex flex-wrap gap-x-2 text-body-lg font-bold break-words text-lime">
            {edit.hashtags.map((h, i) => (
              <span key={`${h}-${i}`} style={after(3 + i)} className="animate-rise">
                #{h}
              </span>
            ))}
          </p>
        )}
        {/* fade, nu rise: butoanele stau jos, iar 12 px în plus ar aduce o bară de scroll cât intră */}
        <div style={after(4)} className="mt-auto flex animate-fade-in flex-col gap-3">
          {text && <CopyPost text={text} />}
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
      {/* regiunea live rămâne aceeași (altfel nu se mai anunță); doar textul din ea intră din nou */}
      <p role="status" className="text-body text-snow/70">
        {unlocked !== null && (
          <span key={unlocked} className="block animate-fade-in">
            {unlocked > 0 ? `${unlocked} memories unlocked on fans' phones.` : "Memories are already unlocked."}
          </span>
        )}
      </p>
      {state === "error" && (
        <p role="alert" className="animate-shake text-body font-semibold text-pink">
          Couldn&apos;t unlock the memories. Press again.
        </p>
      )}
    </>
  );
}
