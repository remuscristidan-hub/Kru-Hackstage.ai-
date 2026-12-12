"use client";

import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { DEMO_SQUADS } from "@/components/fan/demo-squads";
import { useCamera } from "@/hooks/use-camera";
import { useDrop, type DropPhase } from "@/hooks/use-drop";
import { useFanProfile } from "@/hooks/use-join-squad";

const TITLES: Record<DropPhase, string> = {
  ready: "Get ready for the DROP",
  countdown: "MIRA K triggered the DROP",
  recording: "Filming",
  uploading: "Sending your clip",
  sent: "Clip sent",
  error: "Clip not sent",
};

export function DropScreen() {
  const profile = useFanProfile();
  const camera = useCamera();
  const { phase, secondsLeft, simulateDrop, retry } = useDrop(camera.stream, profile);

  if (profile === undefined) return <main className="flex-1 bg-black" />;

  if (profile === null) {
    return (
      <main className="flex flex-1 flex-col gap-4 bg-black px-6 pt-14 text-white">
        <p className="text-label uppercase">Sunwave 2027 · Costinești</p>
        <h1 className="font-display text-display-sm">Join a squad first</h1>
        <p className="text-body">Scan your squad&apos;s QR code to get in on the DROP.</p>
      </main>
    );
  }

  return (
    <main className="flex flex-1 flex-col gap-4 bg-black px-6 pt-14 pb-8 text-white">
      <p className="text-label uppercase">
        {DEMO_SQUADS[profile.squadId] ?? "Your squad"} · {profile.nickname}
      </p>
      <h1 className="font-display text-display-sm" aria-live="polite">
        {TITLES[phase]}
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
        <div aria-hidden className="pointer-events-none absolute inset-4 rounded-[20px] border-2 border-dashed border-punk" />

        {phase === "countdown" && (
          <div className="absolute inset-0 flex items-center justify-center bg-black">
            <span className="font-display text-display-2xl text-punk" aria-label={`${secondsLeft} seconds`}>
              {secondsLeft}
            </span>
          </div>
        )}
        {phase === "recording" && (
          <span className="absolute top-6 left-6 flex items-center gap-2 rounded-full bg-red px-3 py-2 text-chip text-snow">
            <span aria-hidden className="size-2 rounded-full bg-snow" />
            REC · 0:{String(secondsLeft).padStart(2, "0")}
          </span>
        )}
      </div>

      {!camera.stream ? (
        <>
          <Button size="lg" className="w-full" onClick={camera.start}>
            Turn on camera
          </Button>
          {camera.error && <p role="alert" className="text-body font-semibold text-red">{camera.error}</p>}
        </>
      ) : phase === "ready" ? (
        <>
          <p className="text-body-lg">You&apos;re in. Keep this screen open until the DROP.</p>
          {/* mock: dispare când vine countdown-ul real pe canalul drop:{event_id} */}
          <Button variant="outline" size="lg" className="w-full" onClick={simulateDrop}>
            Test DROP
          </Button>
        </>
      ) : phase === "sent" ? (
        <>
          <p className="text-body-lg">+10 points for {DEMO_SQUADS[profile.squadId] ?? "your squad"}.</p>
          <Link href="/battles" className={buttonVariants({ size: "lg", className: "w-full" })}>
            See the leaderboard
          </Link>
        </>
      ) : phase === "error" ? (
        <>
          <p role="alert" className="text-body font-semibold text-red">Couldn&apos;t send your clip.</p>
          <Button size="lg" className="w-full" onClick={retry}>
            Try again
          </Button>
        </>
      ) : (
        <p className="text-body-lg">{phase === "uploading" ? "Hold on, almost there." : "Keep the phone steady."}</p>
      )}
    </main>
  );
}
