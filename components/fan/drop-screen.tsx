"use client";

import Link from "next/link";
import { outlineButton, primaryButton } from "@/components/fan/fan-button";
import { useCamera } from "@/hooks/use-camera";
import { useDrop, type DropPhase, type EditCredit } from "@/hooks/use-drop";
import { joinHref, useFanProfile } from "@/hooks/use-join-squad";
import { ArrowLeft } from "lucide-react";

// cât se filmează sau se urcă, fanul nu are de ce să plece: ieșirea apare doar în rest
const BUSY: DropPhase[] = ["countdown", "recording", "uploading"];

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
  missed: "Clip missed",
};

export function DropScreen() {
  const profile = useFanProfile();
  const camera = useCamera();
  const { phase, secondsLeft, retry, credit, link, reconnect } = useDrop(camera.stream, profile);

  if (profile === undefined) return <main className="flex-1 bg-black" />;

  if (profile === null) {
    return (
      <main className="flex flex-1 flex-col gap-4 bg-black px-6 pt-14 text-snow">
        <h1 className="font-display text-display-sm">Join a squad first</h1>
        <p className="text-body text-snow/70">Scan your squad&apos;s QR code, or pick a squad from an event.</p>
        <Link href="/discover" className={primaryButton}>
          Find a squad
        </Link>
      </main>
    );
  }

  return (
    <main className="flex flex-1 flex-col gap-4 bg-black px-6 pt-14 pb-8 text-snow">
      <div className="flex min-h-11 items-center gap-3">
        {!BUSY.includes(phase) && (
          <Link
            href={profile.squadId ? `/squads/${profile.squadId}` : "/hype"}
            aria-label={profile.squadId ? `Back to ${profile.squadName ?? "your squad"}` : "Back"}
            className="flex size-11 shrink-0 items-center justify-center rounded-full border border-pink"
          >
            <ArrowLeft size={20} aria-hidden />
          </Link>
        )}
        <p className="truncate text-label text-snow/70 uppercase">
          {profile.squadId ? (profile.squadName ?? "Your squad") : "Solo"} · {profile.nickname}
        </p>
      </div>
      <h1 className="font-display text-display-sm">
        {phase === "countdown" && profile.artistName ? `${profile.artistName} triggered the DROP` : TITLES[phase]}
      </h1>
      {/* o singură regiune live, mereu în pagină: cititorul de ecran anunță fiecare fază și creditul, o dată */}
      <p role="status" className="sr-only">
        {TITLES[phase]}
        {(phase === "sent" || phase === "ready") && credit ? `. ${CREDIT_TEXT[credit]}` : ""}
      </p>

      {/* Viewfinder */}
      <div className="relative min-h-64 flex-1 overflow-hidden rounded-sheet bg-ink">
        {camera.stream && (
          <video
            ref={(el) => {
              if (el && el.srcObject !== camera.stream) el.srcObject = camera.stream;
            }}
            autoPlay
            muted
            playsInline
            // previzualizarea în oglindă, ca la selfie; doar imaginea de pe ecran, clipul trimis rămâne neoglindit.
            // Nu și camera din spate (scena ar apărea întoarsă); camera de laptop nu raportează facingMode
            className={`absolute inset-0 h-full w-full object-cover ${camera.stream.getVideoTracks()[0]?.getSettings().facingMode === "environment" ? "" : "-scale-x-100"}`}
          />
        )}
        {/* rounded-[20px]: cadrul punctat din specificația Viewfinder (componente.md) */}
        <div aria-hidden className="pointer-events-none absolute inset-4 rounded-[20px] border-2 border-dashed border-lime" />

        {phase === "countdown" && (
          <div className="absolute inset-0 flex items-center justify-center bg-black">
            <span aria-hidden className="font-display text-display-2xl text-lime tabular-nums">
              {secondsLeft}
            </span>
          </div>
        )}
        {phase === "recording" && (
          <span className="absolute top-6 left-6 flex items-center gap-2 rounded-full bg-pink px-3 py-2 text-chip text-black tabular-nums">
            <span aria-hidden className="size-2 animate-pulse rounded-full bg-black motion-reduce:animate-none" />
            REC · 0:{String(secondsLeft).padStart(2, "0")}
          </span>
        )}
      </div>

      {/* creditul ultimului drop rămâne vizibil după ce fanul închide și redeschide /drop (contracte.md, Ghid §1, 14:35) */}
      {phase === "ready" && credit && (
        <p className={credit === "used" ? "text-body-lg font-bold text-lime" : "text-body text-snow/70"}>
          Last DROP: {CREDIT_TEXT[credit]}
        </p>
      )}

      {!camera.stream ? (
        <>
          <button className={primaryButton} onClick={camera.start}>
            Turn on camera
          </button>
          {camera.error && <p role="alert" className="text-body font-semibold text-pink">{camera.error}</p>}
          {/* contracte.md, Ghid §6: fanul află înainte să filmeze că montajul e public */}
          <p className="text-body-sm text-snow/70">Your clip may appear in this drop&apos;s public video.</p>
        </>
      ) : phase === "ready" ? (
        link === "lost" ? (
          <>
            {/* fără canal telefonul nu aude countdown-ul: fanul trebuie să afle acum, nu după DROP */}
            <p role="alert" className="text-body font-semibold text-pink">
              Lost the connection to the DROP. Reconnecting…
            </p>
            <button className={primaryButton} onClick={reconnect}>
              Reconnect now
            </button>
          </>
        ) : (
          <p className="text-body-lg">
            {link === "live" ? "You're in. Keep this screen open until the DROP." : "Connecting to the DROP…"}
          </p>
        )
      ) : phase === "sent" ? (
        <>
          <p className="text-body-lg">+10 points for {profile.squadId ? (profile.squadName ?? "your squad") : "you"}.</p>
          <p className={credit === "used" ? "text-body-lg font-bold text-lime" : "text-body text-snow/70"}>
            {CREDIT_TEXT[credit ?? "cutting"]}
          </p>
          <Link href="/battles" className={primaryButton}>
            See the leaderboard
          </Link>
          {!profile.hasAccount && (
            <Link href="/account" className={outlineButton}>
              Keep your memory: create an account
            </Link>
          )}
        </>
      ) : phase === "rejoin" ? (
        <>
          <p role="alert" className="text-body font-semibold text-pink">Your session ran out. Join again, then retry.</p>
          <Link href={joinHref(profile)} className={primaryButton}>
            Join again
          </Link>
        </>
      ) : phase === "ended" ? (
        <>
          <p className="text-body-lg">The AI is cutting tonight&apos;s clip. Keep this screen open for the next DROP.</p>
          <Link href="/battles" className={primaryButton}>
            See the leaderboard
          </Link>
        </>
      ) : phase === "missed" ? (
        <>
          <p className="text-body-lg">Your clip didn&apos;t make this DROP. Keep this screen open for the next one.</p>
          <Link href="/battles" className={primaryButton}>
            See the leaderboard
          </Link>
        </>
      ) : phase === "error" ? (
        <>
          <p role="alert" className="text-body font-semibold text-pink">Couldn&apos;t send your clip.</p>
          <button className={primaryButton} onClick={retry}>
            Try again
          </button>
        </>
      ) : (
        <p className="text-body-lg">{phase === "uploading" ? "Hold on, almost there." : "Keep the phone steady."}</p>
      )}
    </main>
  );
}
