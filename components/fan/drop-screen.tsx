"use client";

import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, Camera, CameraOff, Check, CircleAlert, Scissors, Sparkles, type LucideIcon } from "lucide-react";
import { CountUp } from "@/components/fan/count-up";
import { RecordDial } from "@/components/fan/drop-dial";
import { outlineButton, primaryButton } from "@/components/fan/fan-button";
import { exit } from "@/components/fan/motion";
import { useCamera } from "@/hooks/use-camera";
import { useDrop, type DropPhase, type EditCredit } from "@/hooks/use-drop";
import { joinHref, useFanProfile } from "@/hooks/use-join-squad";

// cât se filmează sau se urcă, fanul nu are de ce să plece: ieșirea apare doar în rest
const BUSY: DropPhase[] = ["countdown", "recording", "uploading"];

// Fluxul DROP, pasul 8: creditul de sub „Clip sent”
const CREDIT_TEXT: Record<EditCredit, string> = {
  cutting: "The AI is cutting the final edit.",
  used: "Your clip is in the final edit.",
  unused: "The final edit is ready.",
  failed: "The AI edit didn't make it this time.",
};
const CREDIT_ICON: Record<EditCredit, LucideIcon> = { cutting: Scissors, used: Sparkles, unused: Check, failed: CircleAlert };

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

// creditul se schimbă live (cutting → used): rândul intră din nou, ca fanul să vadă ce s-a schimbat (key={credit} la folosire)
function CreditLine({ credit, prefix = "" }: { credit: EditCredit; prefix?: string }) {
  const Icon = CREDIT_ICON[credit];
  const used = credit === "used";
  return (
    <p className={`flex animate-rise items-start gap-2 ${used ? "text-body-lg font-bold text-lime" : "text-body text-snow/70"}`}>
      {/* cât taie AI-ul, foarfeca bate în ritmul aplicației (2,4 s) */}
      <Icon size={18} aria-hidden className={`shrink-0 ${used ? "mt-0.5" : "mt-px"} ${credit === "cutting" ? "animate-beat" : ""}`} />
      <span>
        {prefix}
        {CREDIT_TEXT[credit]}
      </span>
    </p>
  );
}

export function DropScreen() {
  const profile = useFanProfile();
  const camera = useCamera();
  const { phase, secondsLeft, retry, credit, link, reconnect } = useDrop(camera.stream, profile);
  const reduce = useReducedMotion();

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

  const triggeredBy = phase === "countdown" ? profile.artistName : null;
  // zona de jos se schimbă pe faze; countdown → filmare → upload rămâne aceeași zonă, ca inelul din jurul butonului să nu repornească.
  // iOS oprește camera când fanul blochează telefonul: „Turn on camera” ia locul zonei doar înainte de filmare,
  // ca upload-ul, „Try again” și creditul să rămână pe ecran
  const zone =
    !camera.stream && (phase === "ready" || phase === "countdown")
      ? "camera"
      : phase === "ready"
        ? link === "lost"
          ? "lost"
          : "ready"
        : BUSY.includes(phase)
          ? "busy"
          : phase;
  // după DROP, fără cameră nu vin nici presence, nici următorul countdown: fanul o repornește de sub rezultat
  const cameraAgain = !camera.stream && (
    <button className={outlineButton} onClick={camera.start}>
      <Camera size={20} aria-hidden />
      Turn on camera for the next DROP
    </button>
  );

  return (
    <main className="flex flex-1 flex-col gap-4 bg-black px-6 pt-14 pb-8 text-snow">
      <div className="flex min-h-11 items-center gap-3">
        {!BUSY.includes(phase) && (
          <Link
            href={profile.squadId ? `/squads/${profile.squadId}` : "/hype"}
            aria-label={profile.squadId ? `Back to ${profile.squadName ?? "your squad"}` : "Back"}
            className="flex size-11 shrink-0 items-center justify-center rounded-full border border-pink transition-transform duration-150 ease-out active:scale-90"
          >
            <ArrowLeft size={20} aria-hidden />
          </Link>
        )}
        <p className="truncate text-label text-snow/70 uppercase">
          {profile.squadId ? (profile.squadName ?? "Your squad") : "Solo"} · {profile.nickname}
        </p>
      </div>
      <h1 className="font-display text-display-sm">
        {/* titlul nou intră la fiecare fază: fanul vede că s-a schimbat ceva și cu ochii pe scenă */}
        <span key={triggeredBy ? `by-${triggeredBy}` : phase} className="block animate-rise">
          {triggeredBy ? (
            <>
              {triggeredBy} triggered the <span className="text-pink">DROP</span>
            </>
          ) : (
            TITLES[phase]
          )}
        </span>
      </h1>
      {/* o singură regiune live, mereu în pagină: cititorul de ecran anunță fiecare fază și creditul, o dată */}
      <p role="status" className="sr-only">
        {TITLES[phase]}
        {(phase === "sent" || phase === "ready") && credit ? `. ${CREDIT_TEXT[credit]}` : ""}
      </p>

      {/* Viewfinder */}
      <div className="relative min-h-64 flex-1 animate-rise overflow-hidden rounded-sheet bg-ink">
        {camera.stream ? (
          <video
            ref={(el) => {
              if (el && el.srcObject !== camera.stream) el.srcObject = camera.stream;
            }}
            autoPlay
            muted
            playsInline
            // previzualizarea în oglindă, ca la selfie; doar imaginea de pe ecran, clipul trimis rămâne neoglindit.
            // Nu și camera din spate (scena ar apărea întoarsă); camera de laptop nu raportează facingMode
            className={`absolute inset-0 h-full w-full animate-fade-in object-cover ${camera.stream.getVideoTracks()[0]?.getSettings().facingMode === "environment" ? "" : "-scale-x-100"}`}
          />
        ) : (
          <div aria-hidden className="absolute inset-0 flex items-center justify-center">
            <span className="flex size-14 items-center justify-center rounded-full border border-snow/20 text-snow/70">
              {camera.error ? <CameraOff size={26} className="text-pink" /> : <Camera size={26} />}
            </span>
          </div>
        )}
        {/* rounded-[20px]: cadrul punctat din specificația Viewfinder (componente.md).
            Cât fanul e pe canal și așteaptă DROP-ul, cadrul respiră în ritmul pulse-ului DROP */}
        <div
          aria-hidden
          className={`pointer-events-none absolute inset-4 rounded-[20px] border-2 border-dashed border-lime ${camera.stream && phase === "ready" && link === "live" ? "animate-drop-pulse" : ""}`}
        />

        {/* starea canalului, ca pe o cameră: doar decor, textul de sub viewfinder o spune deja */}
        {camera.stream && phase === "ready" && (
          <span
            aria-hidden
            className="absolute top-6 left-6 flex animate-fade-in items-center gap-2 rounded-full bg-black/60 px-3 py-2 text-chip text-snow"
          >
            <span
              className={`size-2 rounded-full transition-colors duration-250 ${link === "live" ? "animate-beat bg-lime" : link === "lost" ? "bg-pink" : "bg-snow/70"}`}
            />
            {link === "live" ? "Ready" : link === "lost" ? "Offline" : "Connecting"}
          </span>
        )}

        {/* Momentul DROP-ului: fiecare cifră cade pe ecran, cu un val lime care pleacă din ea; la 0 fondul negru se stinge
            și rămâne camera. Ieșirea e doar opacitate, deci la reduced motion o tăiem de tot */}
        <AnimatePresence>
          {phase === "countdown" && (
            <motion.div
              key="countdown"
              initial={false}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={reduce ? { duration: 0 } : exit}
              className="absolute inset-0 flex animate-fade-in flex-col items-center justify-center gap-2 bg-black"
            >
              <span
                key={`wave-${secondsLeft}`}
                aria-hidden
                className="absolute inset-0 m-auto size-56 animate-ripple rounded-full border-2 border-lime motion-reduce:hidden"
              />
              <span
                key={secondsLeft}
                aria-hidden
                className="relative animate-count-in font-display text-display-2xl text-lime tabular-nums"
              >
                {secondsLeft}
              </span>
              <p className="relative text-body-lg text-snow">Point your phone at the stage</p>
            </motion.div>
          )}
        </AnimatePresence>

        {phase === "recording" && (
          <span className="absolute top-6 left-6 flex animate-fade-in items-center gap-2 rounded-full bg-pink px-3 py-2 text-chip text-black tabular-nums">
            <span aria-hidden className="size-2 animate-beat rounded-full bg-black" />
            REC · 0:{String(secondsLeft).padStart(2, "0")}
          </span>
        )}

        {/* stickerul se lipește pe cadru când pleacă clipul și încă o dată când AI-ul îl alege pentru montaj */}
        {phase === "sent" && (
          <span
            key={credit === "used" ? "edit" : "sent"}
            aria-hidden
            className="absolute top-6 right-6 -rotate-6 animate-stamp rounded-sticker bg-lime px-3 py-1.5 text-chip font-bold text-ink uppercase"
          >
            {credit === "used" ? "In the final edit" : "Clip sent"}
          </span>
        )}
      </div>

      {/* min-h-30 = înălțimea zonei busy (RecordDial 84 + 12 + un rând): viewfinder-ul (flex-1) nu se micșorează
          când pornește countdown-ul, deci camera nu se reîncadrează chiar în momentul DROP-ului */}
      <div className="flex min-h-30 flex-col gap-4">
        {/* creditul ultimului drop rămâne vizibil după ce fanul închide și redeschide /drop (contracte.md, Ghid §1, 14:35) */}
        {phase === "ready" && credit && <CreditLine key={credit} credit={credit} prefix="Last DROP: " />}

        {/* zona nouă intră la fiecare fază. Fără exit: butoanele vechi („Try again”) dispar pe loc, ca înainte,
            deci un al doilea tap nu poate porni încă un upload */}
        <div key={zone} className="flex animate-rise flex-col gap-4">
          {zone === "camera" ? (
            <>
              <button className={primaryButton} onClick={camera.start}>
                <Camera size={20} aria-hidden />
                Turn on camera
              </button>
              {camera.error && (
                <p key={camera.error} role="alert" className="animate-shake text-body font-semibold text-pink">
                  {camera.error}
                </p>
              )}
              {/* contracte.md, Ghid §6: fanul află înainte să filmeze că montajul e public */}
              <p className="text-body-sm text-snow/70">Your clip may appear in this drop&apos;s public video.</p>
            </>
          ) : zone === "lost" ? (
            <>
              {/* fără canal telefonul nu aude countdown-ul: fanul trebuie să afle acum, nu după DROP */}
              <p role="alert" className="animate-shake text-body font-semibold text-pink">
                Lost the connection to the DROP. Reconnecting…
              </p>
              <button className={primaryButton} onClick={reconnect}>
                Reconnect now
              </button>
            </>
          ) : zone === "ready" ? (
            <p key={link} className="animate-fade-in text-body-lg">
              {link === "live" ? "You're in. Keep this screen open until the DROP." : "Connecting to the DROP…"}
            </p>
          ) : zone === "busy" ? (
            <div className="flex flex-col items-center gap-3">
              <RecordDial phase={phase} secondsLeft={secondsLeft} />
              <p key={phase === "uploading" ? "uploading" : "filming"} className="animate-fade-in text-center text-body-lg">
                {phase === "uploading" ? "Hold on, almost there." : "Keep the phone steady."}
              </p>
            </div>
          ) : phase === "sent" ? (
            <>
              <div className="relative flex flex-col gap-3 rounded-card bg-ink p-5">
                {/* punctele câștigate urcă din card și se sting; hidden la reduced motion, altfel ar rămâne pe loc */}
                <span
                  aria-hidden
                  className="absolute top-5 right-5 animate-float-up font-display text-title text-lime motion-reduce:hidden"
                >
                  +10
                </span>
                <p className="flex flex-col">
                  {/* cifra urcă de la +0, deci cititorul de ecran primește „+10” fix, ca înainte */}
                  <span aria-hidden className="font-display text-display-lg text-lime">
                    +<CountUp value={10} from={0} />
                  </span>
                  <span className="text-body-lg">
                    <span className="sr-only">+10 </span>points for {profile.squadId ? (profile.squadName ?? "your squad") : "you"}.
                  </span>
                </p>
                <CreditLine key={credit ?? "cutting"} credit={credit ?? "cutting"} />
              </div>
              <Link href="/battles" className={primaryButton}>
                See the leaderboard
              </Link>
              {!profile.hasAccount && (
                <Link href="/account" className={outlineButton}>
                  Keep your memory: create an account
                </Link>
              )}
              {cameraAgain}
            </>
          ) : phase === "rejoin" ? (
            <>
              <p role="alert" className="animate-shake text-body font-semibold text-pink">
                Your session ran out. Join again, then retry.
              </p>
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
              {cameraAgain}
            </>
          ) : phase === "missed" ? (
            <>
              <p className="text-body-lg">Your clip didn&apos;t make this DROP. Keep this screen open for the next one.</p>
              <Link href="/battles" className={primaryButton}>
                See the leaderboard
              </Link>
              {cameraAgain}
            </>
          ) : (
            <>
              <p role="alert" className="animate-shake text-body font-semibold text-pink">
                Couldn&apos;t send your clip.
              </p>
              <button className={primaryButton} onClick={retry}>
                Try again
              </button>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
