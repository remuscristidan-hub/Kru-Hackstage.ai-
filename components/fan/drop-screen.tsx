"use client";

import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { useCamera } from "@/hooks/use-camera";
import { useDrop, type DropPhase, type EditCredit } from "@/hooks/use-drop";
import { useFanProfile } from "@/hooks/use-join-squad";

// mock: înlocuiește cu varianta lg din components/ui/button când o restilizează Design+Pitch (56 px, pastilă)
const BUTTON = "h-14 w-full rounded-full px-6 text-button font-bold";

// Fluxul DROP, pasul 8: creditul de sub „Clip sent”
const CREDIT_TEXT: Record<EditCredit, string> = {
  cutting: "The AI is cutting the final edit.",
  used: "Your clip is in the final edit.",
  unused: "The final edit is ready.",
  failed: "The AI edit didn't make it this time.",
};

const TITLES: Record<DropPhase, string> = {
  ready: "Get ready for the DROP",
  countdown: "The DROP is live",
  recording: "Filming",
  uploading: "Sending your clip",
  sent: "Clip sent",
  error: "Clip not sent",
  rejoin: "Join your squad again",
  ended: "The DROP is over",
};

export function DropScreen() {
  const profile = useFanProfile();
  const camera = useCamera();
  const { phase, secondsLeft, retry, credit } = useDrop(camera.stream, profile);

  if (profile === undefined) return <main className="flex-1 bg-black" />;

  if (profile === null) {
    return (
      <main className="flex flex-1 flex-col gap-4 bg-black px-6 pt-14 text-snow">
        <h1 className="font-display text-display-sm">Join a squad first</h1>
        <p className="text-body">Scan your squad&apos;s QR code to get in on the DROP.</p>
      </main>
    );
  }

  return (
    <main className="flex flex-1 flex-col gap-4 bg-black px-6 pt-14 pb-8 text-snow">
      <p className="text-label text-snow/70 uppercase">
        {profile.squadName ?? "Your squad"} · {profile.nickname}
      </p>
      <h1 className="font-display text-display-sm" aria-live="polite">
        {phase === "countdown" && profile.artistName ? `${profile.artistName} triggered the DROP` : TITLES[phase]}
      </h1>

      {/* Viewfinder */}
      <div className="relative min-h-0 flex-1 overflow-hidden rounded-sheet bg-ink">
        {camera.stream && (
          <video
            ref={(el) => {
              if (el && el.srcObject !== camera.stream) el.srcObject = camera.stream;
            }}
            autoPlay
            muted
            playsInline
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}
        <div aria-hidden className="pointer-events-none absolute inset-4 rounded-[20px] border-2 border-dashed border-lime" />

        {phase === "countdown" && (
          <div className="absolute inset-0 flex items-center justify-center bg-black">
            <span className="font-display text-display-2xl text-lime" aria-label={`${secondsLeft} seconds`}>
              {secondsLeft}
            </span>
          </div>
        )}
        {phase === "recording" && (
          <span className="absolute top-6 left-6 flex items-center gap-2 rounded-full bg-pink px-3 py-2 text-chip text-ink">
            <span aria-hidden className="size-2 rounded-full bg-ink" />
            REC · 0:{String(secondsLeft).padStart(2, "0")}
          </span>
        )}
      </div>

      {/* creditul ultimului drop rămâne vizibil după ce fanul închide și redeschide /drop (contracte.md, Ghid §1, 14:35) */}
      {phase === "ready" && credit && (
        <p className={credit === "used" ? "text-body-lg font-bold text-lime" : "text-body text-snow/70"} aria-live="polite">
          Last DROP: {CREDIT_TEXT[credit]}
        </p>
      )}

      {!camera.stream ? (
        <>
          <Button size="lg" className={BUTTON} onClick={camera.start}>
            Turn on camera
          </Button>
          {camera.error && <p role="alert" className="text-body font-semibold text-pink">{camera.error}</p>}
        </>
      ) : phase === "ready" ? (
        <>
          <p className="text-body-lg">You&apos;re in. Keep this screen open until the DROP.</p>
        </>
      ) : phase === "sent" ? (
        <>
          <p className="text-body-lg">+10 points for {profile.squadName ?? "your squad"}.</p>
          <p className={credit === "used" ? "text-body-lg font-bold text-lime" : "text-body text-snow/70"} aria-live="polite">
            {CREDIT_TEXT[credit ?? "cutting"]}
          </p>
          <Link href="/battles" className={buttonVariants({ size: "lg", className: BUTTON })}>
            See the leaderboard
          </Link>
        </>
      ) : phase === "rejoin" ? (
        <>
          <p role="alert" className="text-body font-semibold text-pink">Your session ran out. Join again, then retry.</p>
          <Link href={`/join/${profile.squadId}`} className={buttonVariants({ size: "lg", className: BUTTON })}>
            Join again
          </Link>
        </>
      ) : phase === "ended" ? (
        <>
          <p className="text-body-lg">The AI is cutting tonight&apos;s clip. Keep this screen open for the next DROP.</p>
          <Link href="/battles" className={buttonVariants({ size: "lg", className: BUTTON })}>
            See the leaderboard
          </Link>
        </>
      ) : phase === "error" ? (
        <>
          <p role="alert" className="text-body font-semibold text-pink">Couldn&apos;t send your clip.</p>
          <Button size="lg" className={BUTTON} onClick={retry}>
            Try again
          </Button>
        </>
      ) : (
        <p className="text-body-lg">{phase === "uploading" ? "Hold on, almost there." : "Keep the phone steady."}</p>
      )}
    </main>
  );
}
