"use client";

import Link from "next/link";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, useReducedMotion } from "motion/react";
import { ArrowLeft, Camera, Check as CheckIcon, KeyRound, RotateCcw } from "lucide-react";
import { Input } from "@/components/ui/input";
import { CheckBox, type FieldStatus, StatusIcon, StepBar, StepScreen, useShake, Viewfinder } from "@/components/fan/account-ui";
import { outlineButton, primaryButton } from "@/components/fan/fan-button";
import { JoinCelebration } from "@/components/fan/join-celebration";
import { enter, exit, staggerDelay } from "@/components/fan/motion";
import { createAccount, requestPhotoUpload, saveFullName, setMyPhoto, signInAndRestore, uploadPhoto } from "@/hooks/use-account";
import { checkHandle, HANDLE_MESSAGES, normalizeHandle, suggestHandles, useHandleCheck } from "@/hooks/use-handle-check";
import {
  addToEvent,
  clearPendingJoin,
  hadAccount,
  hasAccount,
  joinHref,
  readPendingJoin,
  SignInNeeded,
  SquadFull,
  startProfile,
  useFanProfile,
  usePendingJoin,
} from "@/hooks/use-join-squad";
import { createClient } from "@/lib/supabase/client";

// Aplicația merge doar cu cont: nume și @username, acord, vârstă, poză, email și parolă, apoi squad-ul ales
// (contracte.md, pasul 9 și Ghid §6, în ordinea nouă: contul înainte de join)
type Step = "nickname" | "consent" | "age" | "photo" | "login" | "unavailable" | "signin";
type Upload = { path: string; token: string };

const FIELD = "h-12 rounded-input border-snow bg-snow px-4 text-base text-ink";
const ERROR = "text-body font-semibold text-pink";
const PHOTO_SIZE = 480;
const NUMBERED: Partial<Record<Step, number>> = { consent: 1, age: 2, photo: 3, login: 4 };
// fără cont nu se poate folosi aplicația: ecranul rămâne și după ce fanul pleacă și revine (doar cât e deschis tab-ul)
const UNAVAILABLE_KEY = "kru.accountUnavailable";

const TITLES: Record<Step, React.ReactNode> = {
  nickname: "Your name and username",
  consent: (
    <>
      Make your <span className="text-lime">account</span>.
    </>
  ),
  age: "Your date of birth",
  photo: "Take your photo",
  login: "Email and password",
  unavailable: "Accounts aren't available",
  signin: "Sign in",
};

// Pașii alunecă pe orizontală: înainte spre stânga, înapoi spre dreapta. welcome = contul e gata, cât pleacă fanul în squad
type Screen = Step | "welcome" | "join-error";
const ORDER: Screen[] = ["nickname", "consent", "age", "photo", "login", "signin", "unavailable", "join-error", "welcome"];
const SLIDE = 40;
const INSTANT = { duration: 0 };
const STICKER = "absolute -top-3 right-4 -rotate-6 animate-stamp rounded-sticker bg-lime px-3 py-1.5 text-chip font-bold text-ink uppercase";

// fiecare pas e alt ecran: cititorul de ecran pornește de la titlu. Ref stabil (nu inline), deci focusul se mută doar când apare titlul pasului nou
const focusOnMount = (el: HTMLHeadingElement | null) => el?.focus();

// doar ca să știm dacă arătăm bifa părintelui; decide serverul, iar pragul nu apare pe ecran
function ageOf(birthDate: string) {
  const [y, m, d] = birthDate.split("-").map(Number);
  const now = new Date();
  const month = now.getMonth() + 1;
  return now.getFullYear() - y - (month < m || (month === m && now.getDate() < d) ? 1 : 0);
}

// next = ecranul de pe care a venit fanul; doar o cale din aplicație, nu alt site
function safeNext(next: string | null): Route | null {
  if (!next) return null;
  try {
    const url = new URL(next, location.origin);
    // /.//evil.com are origin-ul nostru, dar calea iese //evil.com: router-ul ar pleca pe alt site
    const path = url.pathname + url.search;
    return url.origin === location.origin && !path.startsWith("//") && !url.pathname.startsWith("/account") ? (path as Route) : null;
  } catch {
    return null;
  }
}

export function AccountFlow({ startWithSignIn, next }: { startWithSignIn: boolean; next: string | null }) {
  const profile = useFanProfile();
  const pending = usePendingJoin();
  const router = useRouter();
  const [step, setStep] = useState<Step | null>(null);
  const [upload, setUpload] = useState<Upload | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // full = squad-ul s-a umplut cât fanul își făcea contul: nu are ce reîncerca, alege alt squad
  const [joinError, setJoinError] = useState<"failed" | "full" | null>(null);
  // intrarea în squad după cont a reușit: momentul cu confetti, apoi /drop
  const [celebrate, setCelebrate] = useState<{ squadName: string | null } | null>(null);
  const toDrop = useCallback(() => router.replace("/drop"), [router]);
  // doar vizual: contul e gata și fanul pleacă (în squad sau înapoi); finish() rămâne neschimbat
  const [welcome, setWelcome] = useState(false);
  const reduce = useReducedMotion();
  // poza apare pe Me abia după ce există contul
  const photoUrl = useRef<string | null>(null);
  // numele real stă doar în memorie până trece de acord și vârstă; după o reîncărcare, fanul îl pune din Me
  const [fullName, setFullName] = useState<string | null>(null);

  // cu cont: în squad-ul ales înainte (apoi /drop) sau înapoi pe ecranul de pe care a venit
  const finish = useCallback(
    async (fallback: Route = "/discover") => {
      const join = readPendingJoin();
      if (!join) return router.replace(safeNext(next) ?? fallback);
      try {
        await addToEvent(join);
        router.prefetch("/drop");
        setCelebrate({ squadName: join.squadName });
      } catch (err) {
        if (err instanceof SquadFull) return setJoinError("full");
        console.error("join after account failed", err);
        setJoinError("failed");
      }
    },
    [next, router],
  );

  // telefonul are deja cont (alt tab, sesiune refăcută): fluxul nu mai are ce face
  useEffect(() => {
    let active = true;
    createClient()
      .auth.getSession()
      .then(({ data }) => {
        if (active && hasAccount(data.session?.user)) finish();
      });
    return () => {
      active = false;
    };
  }, [finish]);

  // primul ecran: cine a avut cont pe telefon intră cu el; cine are profil (telefoanele de test, anonime) sare peste nume.
  // Se citește după hidratare (mai jos, main gol până atunci), deci storage-ul e deja disponibil
  const client = typeof window !== "undefined";
  const unavailable = client && sessionStorage.getItem(UNAVAILABLE_KEY) === "1";
  const hadOne = client && hadAccount();
  const first: Step = unavailable ? "unavailable" : hadOne ? "signin" : profile ? "consent" : "nickname";
  const current = step ?? (startWithSignIn ? "signin" : first);

  // ecranul de acum și direcția față de cel de dinainte (stare derivată în render, fără efect)
  const screen: Screen = joinError && pending ? "join-error" : welcome && !joinError ? "welcome" : current;
  const [shown, setShown] = useState(screen);
  const [dir, setDir] = useState(1);
  if (screen !== shown) {
    setShown(screen);
    setDir(ORDER.indexOf(screen) >= ORDER.indexOf(shown) ? 1 : -1);
  }

  const toSignIn = (message: string) => (setNotice(message), setStep("signin"));

  if (profile === undefined || pending === undefined) return <main className="flex-1 bg-black" />;

  const number = NUMBERED[current];
  // x e oprit de MotionConfig la reduced motion; opacitatea nu, deci tranziția devine 0
  const slide = {
    enter: (d: number) => ({ opacity: 0, x: d * SLIDE }),
    center: { opacity: 1, x: 0, transition: reduce ? INSTANT : enter },
    leave: (d: number) => ({ opacity: 0, x: -d * SLIDE, transition: reduce ? INSTANT : exit }),
  };

  return (
    // overflow-x-clip: pasul care alunecă nu face scroll orizontal pe telefon
    <main className="flex flex-1 flex-col gap-4 overflow-x-clip px-6 pt-14 pb-8">
      {celebrate && <JoinCelebration squadName={celebrate.squadName} onDone={toDrop} />}
      <header className="flex flex-col gap-3">
        {pending && (
          <Link
            href={joinHref(pending)}
            aria-label="Back to the squad"
            className="flex size-11 items-center justify-center rounded-full border border-pink transition-transform duration-150 ease-out active:scale-90"
          >
            <ArrowLeft size={20} aria-hidden />
          </Link>
        )}
        <p className="text-label text-snow/70 uppercase">{number ? `Your account · Step ${number} of 4` : "Your account"}</p>
        {/* welcome are bara plină și după sign-in, unde current rămâne „signin” */}
        {(screen === "welcome" || (current !== "signin" && current !== "unavailable")) && <StepBar filled={screen === "welcome" ? 4 : (number ?? 0)} />}
      </header>

      <AnimatePresence mode="wait" custom={dir}>
        <StepScreen key={screen} custom={dir} variants={slide} initial="enter" animate="center" exit="leave" className="flex flex-col gap-4">
          <h1 ref={focusOnMount} tabIndex={-1} className="font-display text-display-sm focus:outline-none">
            {screen === "welcome" ? (
              <>
                You&apos;re <span className="text-lime">in</span>.
              </>
            ) : (
              TITLES[current]
            )}
          </h1>

          {joinError === "full" && pending ? (
            <>
              <p role="alert" className={`${ERROR} animate-shake`}>
                Your account is ready, but this squad is full.
              </p>
              <Link href={`/discover/${pending.eventId}`} onClick={clearPendingJoin} className={primaryButton}>
                Pick another squad
              </Link>
            </>
          ) : joinError && pending ? (
            <>
              <p role="alert" className={`${ERROR} animate-shake`}>
                Your account is ready, but joining didn&apos;t work.
              </p>
              <button className={primaryButton} onClick={() => (setJoinError(null), finish())}>
                Try again
              </button>
              <Link href={joinHref(pending)} onClick={clearPendingJoin} className={outlineButton}>
                Back to the squad
              </Link>
            </>
          ) : screen === "welcome" ? (
            pending ? (
              // momentul de final: cardul squad-ului (sau solo) și stickerul care se lipește, cât se face intrarea
              <div className="relative flex flex-col gap-3 rounded-card bg-pink p-5 text-black">
                <p className="text-label uppercase">{pending.squadName ? "Your squad" : "Filming solo"}</p>
                <p className="font-display text-display-md text-balance uppercase">{pending.squadName ?? "Solo"}</p>
                <p className="text-body-lg">Opening the DROP screen…</p>
                <span className={STICKER} style={{ animationDelay: "250ms" }}>
                  Account ready
                </span>
              </div>
            ) : (
              <p className="text-body-lg">One moment…</p>
            )
          ) : current === "signin" ? (
            <SignInForm
              notice={notice}
              onDone={(restored) => (setWelcome(true), finish(restored ? "/me" : "/discover"))}
              // cine a avut cont pe telefon nu face altul: ar trece prin trei ecrane și s-ar întoarce aici
              onNew={hadOne ? undefined : () => setStep(first === "signin" ? "consent" : first)}
            />
          ) : current === "nickname" ? (
            <ProfileStep
              onDone={(user, name) => (hasAccount(user) ? (setWelcome(true), finish()) : (setFullName(name), setStep("consent")))}
              onSignIn={toSignIn}
            />
          ) : current === "consent" ? (
            <Consent onNext={() => setStep("age")} />
          ) : current === "age" ? (
            <AgeForm
              fullName={fullName}
              onUpload={(u) => (setUpload(u), setStep("photo"))}
              onUnavailable={() => (clearPendingJoin(), sessionStorage.setItem(UNAVAILABLE_KEY, "1"), setStep("unavailable"))}
              onJoin={() => setStep("nickname")}
            />
          ) : current === "photo" && upload ? (
            <PhotoStep upload={upload} onDone={(url) => ((photoUrl.current = url), setStep("login"))} />
          ) : current === "login" ? (
            <LoginForm
              onDone={() => (setMyPhoto(photoUrl.current), setWelcome(true), finish())}
              onStep={setStep}
              onSignIn={toSignIn}
              onJoin={() => setStep("nickname")}
            />
          ) : (
            <p className="text-body-lg">kru works only with an account, so you can&apos;t use it for now.</p>
          )}
        </StepScreen>
      </AnimatePresence>
    </main>
  );
}

// Primul pas (contracte.md, Ghid §13): numele real și @username-ul. Username-ul face rândul din profiles,
// din sesiunea anonimă; numele real îl salvează doar serverul, prin PATCH /api/me
function ProfileStep({
  onDone,
  onSignIn,
}: {
  onDone: (user: Awaited<ReturnType<typeof startProfile>>, fullName: string) => void;
  onSignIn: (notice: string) => void;
}) {
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  // fanul și-a ales singur username-ul: numele nu-l mai suprascrie
  const edited = useRef(false);
  const { check, failed } = useHandleCheck(username);
  const [error, setError] = useState<{ field: "name" | "username" | "form"; message: string } | null>(null);
  const [busy, setBusy] = useState(false);
  // doar vizual: fiecare „Continue” cu eroare scutură din nou câmpul, chiar dacă mesajul e același
  const [attempt, setAttempt] = useState(0);

  // numele → username-ul precompletat cu prima variantă liberă, tot editabil
  useEffect(() => {
    const name = fullName.trim();
    if (name.length < 2 || edited.current) return;
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      suggestHandles(name, ctrl.signal)
        .then((s) => !edited.current && s[0] && setUsername(s[0]))
        // doar o sugestie: fără ea, fanul își scrie singur username-ul
        .catch(() => {});
    }, 300);
    return () => (clearTimeout(timer), ctrl.abort());
  }, [fullName]);

  const pick = (handle: string) => ((edited.current = true), setUsername(handle), setError(null));

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAttempt((n) => n + 1);
    const name = fullName.trim().replace(/\s+/g, " ");
    if (name.length < 1 || name.length > 40) return setError({ field: "name", message: "Write your name, up to 40 characters." });
    const handle = normalizeHandle(username);
    if (handle.length < 3) return setError({ field: "username", message: HANDLE_MESSAGES.handle_invalid });
    setBusy(true);
    setError(null);
    try {
      const result = check ?? (await checkHandle(handle));
      if (!result.available) return setError({ field: "username", message: HANDLE_MESSAGES[result.reason ?? "handle_invalid"] });
      const user = await startProfile(handle);
      // numele real îl trimite pasul de vârstă, după acord (cerut de Backend); un cont deja făcut îl trimite acum
      if (hasAccount(user)) await saveFullName(name);
      onDone(user, name);
    } catch (err) {
      if (err instanceof SignInNeeded) return onSignIn("You have an account. Sign in.");
      // indexul unic: altcineva a luat username-ul între verificare și salvare
      if ((err as { code?: string }).code === "23505") return setError({ field: "username", message: HANDLE_MESSAGES.handle_taken });
      // check-ul și trigger-ul din bază (din 19:08): format greșit sau nume rezervat, scăpat de verificarea live
      if ((err as { code?: string }).code === "23514") return setError({ field: "username", message: HANDLE_MESSAGES.handle_invalid });
      console.error("profile failed", err);
      setError({ field: "form", message: "Couldn't continue. Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  }

  const usernameMessage = error?.field === "username" ? error.message : check && !check.available ? HANDLE_MESSAGES[check.reason ?? "handle_invalid"] : null;
  const suggestions = check && !check.available ? check.suggestions : [];
  // iconița din câmp: aceeași stare ca textul de sub el; „checking” cât verificarea live n-a răspuns
  const status: FieldStatus = usernameMessage ? "bad" : check?.available ? "ok" : normalizeHandle(username).length >= 3 && !failed ? "checking" : null;
  const nameField = useShake(error?.field === "name" ? `name-${attempt}` : null);
  // scutură doar la „Continue”; verificarea live o arată iconița, ca să nu tremure câmpul cât scrie fanul
  const usernameField = useShake(error?.field === "username" ? `submit-${attempt}` : null);

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <p className="text-body-lg">kru works with an account. Fans with an account see your name; everyone else sees your username.</p>
      <div className="flex flex-col gap-2">
        <label htmlFor="full-name" className="text-label text-snow/70 uppercase">
          Your name
        </label>
        <div ref={nameField}>
          <Input
            id="full-name"
            className={FIELD}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            autoComplete="name"
            autoCapitalize="words"
            placeholder="e.g. Ana Popescu"
            maxLength={40}
            aria-invalid={error?.field === "name" ? true : undefined}
            aria-describedby={error?.field === "name" ? "name-error" : undefined}
          />
        </div>
        {error?.field === "name" && (
          <p id="name-error" role="alert" className={ERROR}>
            {error.message}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="username" className="text-label text-snow/70 uppercase">
          @username
        </label>
        <div ref={usernameField} className="relative">
          <span aria-hidden className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-base font-semibold text-ink/60">
            @
          </span>
          <Input
            id="username"
            className={`${FIELD} pr-12 pl-9`}
            value={username}
            onChange={(e) => pick(e.target.value.toLowerCase().replace(/\s/g, ""))}
            autoComplete="nickname"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="e.g. ana.popescu"
            maxLength={24}
            aria-invalid={usernameMessage ? true : undefined}
            aria-describedby="username-status"
          />
          <StatusIcon status={status} />
        </div>
        <div id="username-status" aria-live="polite" className="flex flex-col gap-2">
          {usernameMessage ? (
            <p className={ERROR}>{usernameMessage}</p>
          ) : check?.available ? (
            <p className="flex items-center gap-2 text-body font-semibold text-lime">
              <CheckIcon size={18} aria-hidden /> @{check.handle} is free
            </p>
          ) : failed ? (
            <p className="text-body text-snow/70">Couldn&apos;t check the username. It&apos;s checked again when you continue.</p>
          ) : null}
        </div>
        {suggestions.length > 0 && (
          <div role="group" aria-label="Free usernames" className="flex flex-wrap gap-2">
            {suggestions.map((s, i) => (
              <button
                key={s}
                type="button"
                onClick={() => pick(s)}
                // variantele libere intră pe rând, cu pop
                style={{ animationDelay: `${Math.round(staggerDelay(i + 1) * 1000)}ms` }}
                className="flex min-h-11 animate-pop items-center rounded-full border border-pink px-4 text-chip transition-transform duration-150 ease-out active:scale-97"
              >
                @{s}
              </button>
            ))}
          </div>
        )}
      </div>
      {error?.field === "form" && (
        <p role="alert" className={ERROR}>
          {error.message}
        </p>
      )}
      <button type="submit" className={primaryButton} disabled={busy}>
        {busy ? "Saving…" : "Continue"}
      </button>
      <button type="button" className={outlineButton} onClick={() => onSignIn("Your clips, squad and memories come back with your account.")}>
        I have an account
      </button>
    </form>
  );
}

function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    // input-ul real rămâne (sr-only, peer): eticheta, tastatura și cititorul de ecran merg ca la un checkbox nativ
    <label className="relative flex min-h-11 cursor-pointer items-start gap-3 text-body">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <CheckBox checked={checked} />
      <span className="pt-0.5">{children}</span>
    </label>
  );
}

// două bife separate, ambele obligatorii
function Consent({ onNext }: { onNext: () => void }) {
  const [terms, setTerms] = useState(false);
  const [photo, setPhoto] = useState(false);
  return (
    <>
      <p className="text-body-lg">kru works with an account. It keeps your DROP clips on any phone and shows you other fans&apos; photos.</p>
      <div className="flex flex-col gap-3 rounded-card bg-ink p-5">
        <Check checked={terms} onChange={setTerms}>
          I accept the kru terms.
        </Check>
        <Check checked={photo} onChange={setPhoto}>
          I agree that kru keeps my photo and shows it to kru fans with an account.
        </Check>
      </div>
      <button className={primaryButton} disabled={!(terms && photo)} onClick={onNext}>
        Continue
      </button>
    </>
  );
}

// data stă doar în starea componentei: nu în localStorage, nu în loguri
function AgeForm({
  fullName,
  onUpload,
  onUnavailable,
  onJoin,
}: {
  fullName: string | null;
  onUpload: (u: Upload) => void;
  onUnavailable: () => void;
  onJoin: () => void;
}) {
  const [birthDate, setBirthDate] = useState("");
  const [parent, setParent] = useState(false);
  const [askParent, setAskParent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const age = birthDate ? ageOf(birthDate) : null;
  const showParent = askParent || (age !== null && age >= 14 && age < 16);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!birthDate) return setError("Enter your date of birth.");
    setBusy(true);
    setError(null);
    const result = await requestPhotoUpload(birthDate, showParent && parent);
    // numele real abia acum, după acord și vârstă; „Try again” cere din nou și linkul pozei, care se poate reface
    const saved = result.ok && fullName ? await saveFullName(fullName) : null;
    setBusy(false);
    if (saved?.ok === false) {
      if (saved.reason === "full_name_invalid" || saved.status === 401) return onJoin();
      return setError("Couldn't continue. Check your connection and try again.");
    }
    if (result.ok) return onUpload(result.data);
    if (result.reason === "under_14") return onUnavailable();
    if (result.status === 401 || result.reason === "no_profile") return onJoin();
    if (result.reason === "parental_consent_required") {
      setAskParent(true);
      return setError("Tick the box once a parent agrees.");
    }
    setError(result.reason === "invalid_birth_date" ? "Check your date of birth." : "Couldn't continue. Check your connection and try again.");
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <p className="text-body-lg">We check it once and don&apos;t save it.</p>
      <div className="flex flex-col gap-2">
        <label htmlFor="birth-date" className="text-label text-snow/70 uppercase">
          Date of birth
        </label>
        <Input
          id="birth-date"
          type="date"
          className={FIELD}
          value={birthDate}
          max={new Date().toISOString().slice(0, 10)}
          onChange={(e) => setBirthDate(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "age-error" : undefined}
        />
      </div>
      {showParent && (
        <div className="animate-rise">
          <Check checked={parent} onChange={setParent}>
            My parent agrees.
          </Check>
        </div>
      )}
      {error && (
        <p key={error} id="age-error" role="alert" className={`${ERROR} animate-shake`}>
          {error}
        </p>
      )}
      <button type="submit" className={primaryButton} disabled={busy}>
        {busy ? "Checking…" : "Continue"}
      </button>
    </form>
  );
}

// doar camera frontală, fără galerie: un cadru pătrat, JPEG de ~50–100 KB
function PhotoStep({ upload, onDone }: { upload: Upload; onDone: (url: string) => void }) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [shot, setShot] = useState<{ blob: Blob; url: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const video = useRef<HTMLVideoElement | null>(null);
  const mounted = useRef(true);
  // un singur buton principal care își schimbă eticheta: focusul nu cade pe body când se schimbă pasul
  const primary = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => () => stream?.getTracks().forEach((track) => track.stop()), [stream]);

  async function start() {
    if (!navigator.mediaDevices?.getUserMedia) return setError("This browser can't use the camera. Open the link in Safari or Chrome.");
    try {
      const media = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
      // fanul a plecat cât era deschisă cererea de permisiune: camera nu rămâne pornită
      if (!mounted.current) return media.getTracks().forEach((track) => track.stop());
      setStream(media);
      setError(null);
    } catch {
      setError("Camera is blocked. Allow camera access in your browser settings, then try again.");
    }
  }

  function capture() {
    const el = video.current;
    const ctx = document.createElement("canvas").getContext("2d");
    if (!el?.videoWidth || !ctx) return setError("The camera isn't ready yet. Try again.");
    const side = Math.min(el.videoWidth, el.videoHeight);
    ctx.canvas.width = ctx.canvas.height = PHOTO_SIZE;
    // în oglindă, cum s-a văzut în preview
    ctx.translate(PHOTO_SIZE, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(el, (el.videoWidth - side) / 2, (el.videoHeight - side) / 2, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
    ctx.canvas.toBlob(
      (blob) => {
        if (!blob) return setError("Couldn't take the photo. Try again.");
        setShot({ blob, url: URL.createObjectURL(blob) });
        // cadrul e luat: camera se oprește cât fanul se uită la poză
        setStream(null);
      },
      "image/jpeg",
      0.8,
    );
  }

  function retake() {
    if (shot) URL.revokeObjectURL(shot.url);
    setShot(null);
    primary.current?.focus();
    start();
  }

  // „Retake” după upload = același link (valabil 2 ore); fișierul se suprascrie
  async function send() {
    if (!shot) return;
    setBusy(true);
    setError(null);
    try {
      await uploadPhoto(upload.path, upload.token, shot.blob);
      onDone(shot.url);
    } catch {
      setError("Photo not sent. Check your connection and try again.");
      setBusy(false);
    }
  }

  return (
    <>
      <p className="text-body-lg">Fans with an account see it next to your name.</p>
      {/* cadru rotund, ca avatarul; blițul se aprinde peste poză când e luată */}
      <Viewfinder live={!!stream && !shot} shot={shot?.url ?? null}>
        {shot ? (
          // eslint-disable-next-line @next/next/no-img-element -- blob local, next/image nu ajută aici
          <img src={shot.url} alt="Your photo" className="absolute inset-0 size-full object-cover" />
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
              className="absolute inset-0 size-full -scale-x-100 object-cover"
            />
          )
        )}
      </Viewfinder>
      {error && (
        <p key={error} role="alert" className={`${ERROR} animate-shake`}>
          {error}
        </p>
      )}
      <button ref={primary} className={primaryButton} onClick={shot ? send : stream ? capture : start} disabled={busy}>
        {shot ? <CheckIcon size={20} aria-hidden /> : <Camera size={20} aria-hidden />}
        {shot ? (busy ? "Sending…" : "Use this photo") : stream ? "Take photo" : "Turn on camera"}
      </button>
      {shot && (
        <button className={`${outlineButton} animate-rise`} onClick={retake} disabled={busy}>
          <RotateCcw size={20} aria-hidden />
          Retake
        </button>
      )}
    </>
  );
}

type FieldError = { field: "email" | "password" | null; text: string };

function Credentials({ error, newPassword }: { error: FieldError | null; newPassword: boolean }) {
  return (
    <>
      <div className="flex flex-col gap-2">
        <label htmlFor="email" className="text-label text-snow/70 uppercase">
          Email
        </label>
        <Input
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          className={FIELD}
          aria-invalid={error?.field === "email" ? true : undefined}
          aria-describedby={error?.field === "email" ? "account-error" : undefined}
        />
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="password" className="text-label text-snow/70 uppercase">
          Password
        </label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete={newPassword ? "new-password" : "current-password"}
          className={FIELD}
          aria-invalid={error?.field === "password" ? true : undefined}
          aria-describedby={error?.field === "password" ? "account-error" : undefined}
        />
      </div>
      {error && (
        <p key={error.text} id="account-error" role="alert" className={`${ERROR} animate-shake`}>
          {error.text}
        </p>
      )}
    </>
  );
}

function readCredentials(form: HTMLFormElement) {
  const data = new FormData(form);
  return { email: String(data.get("email") ?? "").trim(), password: String(data.get("password") ?? "") };
}

function LoginForm(props: { onDone: () => void; onStep: (s: Step) => void; onSignIn: (notice: string) => void; onJoin: () => void }) {
  const [error, setError] = useState<FieldError | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { email, password } = readCredentials(event.currentTarget);
    if (!email) return setError({ field: "email", text: "Enter your email address." });
    // contractul cere 8–72 de bytes, nu de caractere (un emoji are 4)
    const bytes = new TextEncoder().encode(password).length;
    if (bytes < 8 || bytes > 72) return setError({ field: "password", text: "Use 8 to 72 characters." });
    setBusy(true);
    setError(null);
    const result = await createAccount(email, password);
    setBusy(false);
    if (result === "ok") return props.onDone();
    if (result === "signin_failed") return props.onSignIn("Your account is ready. Sign in to continue.");
    if (result === "email_taken") return props.onSignIn("This email already has an account. Sign in.");
    // înapoi prin pasul vârstei: linkul de upload vechi poate fi expirat (2 ore)
    if (result === "photo_missing") return props.onStep("age");
    if (result === "age_required") return props.onStep("age");
    if (result === "no_profile") return props.onJoin();
    if (result === "invalid_email") return setError({ field: "email", text: "Check your email address." });
    if (result === "weak_password") return setError({ field: "password", text: "Use 8 to 72 characters." });
    setError({ field: null, text: "Account not created. Check your connection and try again." });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <p className="text-body-lg">Only for signing in. We won&apos;t send you emails.</p>
      <p className="flex items-start gap-3 rounded-tile bg-ink p-4 text-body text-snow/70">
        <KeyRound size={20} aria-hidden className="shrink-0 text-lime" />
        <span>Remember your password: it can&apos;t be reset.</span>
      </p>
      <Credentials error={error} newPassword />
      <button type="submit" className={primaryButton} disabled={busy}>
        {busy ? "Creating…" : "Create account"}
      </button>
    </form>
  );
}

function SignInForm({ notice, onDone, onNew }: { notice: string | null; onDone: (restored: boolean) => void; onNew?: () => void }) {
  const [error, setError] = useState<FieldError | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { email, password } = readCredentials(event.currentTarget);
    if (!email || !password) return setError({ field: email ? "password" : "email", text: "Enter your email and password." });
    setBusy(true);
    setError(null);
    try {
      const result = await signInAndRestore(email, password);
      if (result === "failed") return setError({ field: null, text: "Wrong email or password." });
      onDone(result !== null);
    } catch {
      setError({ field: null, text: "Couldn't sign in. Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <p className="text-body-lg">{notice ?? "Your clips, squad and memories come back with your account."}</p>
      <Credentials error={error} newPassword={false} />
      <button type="submit" className={primaryButton} disabled={busy}>
        {busy ? "Signing in…" : "Sign in"}
      </button>
      {onNew && (
        <button type="button" className={outlineButton} onClick={onNew}>
          Make an account
        </button>
      )}
    </form>
  );
}
