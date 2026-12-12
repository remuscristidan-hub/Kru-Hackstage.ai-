"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Input } from "@/components/ui/input";
import { outlineButton, primaryButton } from "@/components/fan/fan-button";
import { createAccount, requestPhotoUpload, setMyPhoto, signInAndRestore, uploadPhoto } from "@/hooks/use-account";
import { joinHref, useFanProfile } from "@/hooks/use-join-squad";

// Contul de după DROP: acord, vârstă, poză, email și parolă (contracte.md, pasul 9 și Ghid §6)
type Step = "consent" | "age" | "photo" | "login" | "done" | "unavailable" | "signin";
type Upload = { path: string; token: string };

const FIELD = "h-12 rounded-input border-snow bg-snow px-4 text-base text-ink";
const ERROR = "text-body font-semibold text-pink";
const PHOTO_SIZE = 480;
const NUMBERED: Partial<Record<Step, number>> = { consent: 1, age: 2, photo: 3, login: 4 };

const TITLES: Record<Step, React.ReactNode> = {
  consent: (
    <>
      Keep your <span className="text-lime">memories</span>.
    </>
  ),
  age: "Your date of birth",
  photo: "Take your photo",
  login: "Email and password",
  done: "Account ready",
  unavailable: "Accounts aren't available",
  signin: "Sign in",
};

// doar ca să știm dacă arătăm bifa părintelui; decide serverul, iar pragul nu apare pe ecran
function ageOf(birthDate: string) {
  const [y, m, d] = birthDate.split("-").map(Number);
  const now = new Date();
  const month = now.getMonth() + 1;
  return now.getFullYear() - y - (month < m || (month === m && now.getDate() < d) ? 1 : 0);
}

export function AccountFlow({ startWithSignIn }: { startWithSignIn: boolean }) {
  const profile = useFanProfile();
  const router = useRouter();
  const [step, setStep] = useState<Step>(startWithSignIn ? "signin" : "consent");
  const [upload, setUpload] = useState<Upload | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  // poza apare pe Me abia după ce există contul
  const photoUrl = useRef<string | null>(null);

  // fiecare pas e alt ecran: cititorul de ecran pornește de la titlu
  useEffect(() => heading.current?.focus(), [step]);

  const toJoin = () => router.push(profile ? joinHref(profile) : "/discover");
  const toSignIn = (message: string) => (setNotice(message), setStep("signin"));

  if (profile === undefined) return <main className="flex-1 bg-black" />;

  const number = NUMBERED[step];

  return (
    <main className="flex flex-1 flex-col gap-4 px-6 pt-14 pb-8">
      <header className="flex flex-col gap-2">
        <Link href="/me" aria-label="Back to Me" className="flex size-11 items-center justify-center rounded-full border border-pink">
          <ArrowLeft size={20} aria-hidden />
        </Link>
        <p className="text-label text-snow/70 uppercase">{number ? `Your account · Step ${number} of 4` : "Your account"}</p>
        <h1 ref={heading} tabIndex={-1} className="font-display text-display-sm focus:outline-none">
          {step === "consent" && profile?.hasAccount ? "You have an account" : TITLES[step]}
        </h1>
      </header>

      {step === "signin" ? (
        <SignInForm notice={notice} />
      ) : profile === null ? (
        <>
          <p className="text-body-lg">Join a squad first. Your account keeps the clips you film with it.</p>
          <Link href="/discover" className={primaryButton}>
            Find a squad
          </Link>
          <button className={outlineButton} onClick={() => setStep("signin")}>
            I have an account
          </button>
        </>
      ) : step === "consent" && profile.hasAccount ? (
        <Link href="/me" className={primaryButton}>
          Go to Me
        </Link>
      ) : step === "consent" ? (
        <Consent onNext={() => setStep("age")} />
      ) : step === "age" ? (
        <AgeForm onUpload={(u) => (setUpload(u), setStep("photo"))} onUnavailable={() => setStep("unavailable")} onJoin={toJoin} />
      ) : step === "photo" && upload ? (
        <PhotoStep upload={upload} onDone={(url) => ((photoUrl.current = url), setStep("login"))} />
      ) : step === "login" ? (
        <LoginForm onDone={() => (setMyPhoto(photoUrl.current), setStep("done"))} onStep={setStep} onSignIn={toSignIn} onJoin={toJoin} />
      ) : step === "unavailable" ? (
        <>
          <p className="text-body-lg">You can keep filming DROPs. Your memories stay on this phone.</p>
          <Link href="/drop" className={primaryButton}>
            Go to the DROP screen
          </Link>
        </>
      ) : (
        <>
          <p className="text-body-lg">Your memories stay with your account, on any phone.</p>
          <p className="text-body text-snow/70">Remember your password: it can&apos;t be reset.</p>
          <Link href="/me" className={primaryButton}>
            Go to Me
          </Link>
        </>
      )}
    </main>
  );
}

function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex min-h-11 items-start gap-3 text-body">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-6 shrink-0 accent-lime" />
      <span>{children}</span>
    </label>
  );
}

// două bife separate, ambele obligatorii
function Consent({ onNext }: { onNext: () => void }) {
  const [terms, setTerms] = useState(false);
  const [photo, setPhoto] = useState(false);
  return (
    <>
      <p className="text-body-lg">An account keeps your DROP clips on any phone and shows you other fans&apos; photos.</p>
      <Check checked={terms} onChange={setTerms}>
        I accept the kru terms.
      </Check>
      <Check checked={photo} onChange={setPhoto}>
        I agree that kru keeps my photo and shows it to kru fans with an account.
      </Check>
      <button className={primaryButton} disabled={!(terms && photo)} onClick={onNext}>
        Continue
      </button>
    </>
  );
}

// data stă doar în starea componentei: nu în localStorage, nu în loguri
function AgeForm({ onUpload, onUnavailable, onJoin }: { onUpload: (u: Upload) => void; onUnavailable: () => void; onJoin: () => void }) {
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
    setBusy(false);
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
    <form onSubmit={onSubmit} className="flex flex-col gap-3" noValidate>
      <p className="text-body-lg">We check it once and don&apos;t save it.</p>
      <label htmlFor="birth-date" className="text-label uppercase">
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
      {showParent && (
        <Check checked={parent} onChange={setParent}>
          My parent agrees.
        </Check>
      )}
      {error && (
        <p id="age-error" role="alert" className={ERROR}>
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
      <div className="relative aspect-square w-full overflow-hidden rounded-sheet bg-ink">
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
      </div>
      {error && (
        <p role="alert" className={ERROR}>
          {error}
        </p>
      )}
      <button ref={primary} className={primaryButton} onClick={shot ? send : stream ? capture : start} disabled={busy}>
        {shot ? (busy ? "Sending…" : "Use this photo") : stream ? "Take photo" : "Turn on camera"}
      </button>
      {shot && (
        <button className={outlineButton} onClick={retake} disabled={busy}>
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
      <label htmlFor="email" className="text-label uppercase">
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
      <label htmlFor="password" className="text-label uppercase">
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
      {error && (
        <p id="account-error" role="alert" className={ERROR}>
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
    <form onSubmit={onSubmit} className="flex flex-col gap-3" noValidate>
      <p className="text-body-lg">Only for signing in. We won&apos;t send you emails.</p>
      <p className="text-body text-snow/70">Remember your password: it can&apos;t be reset.</p>
      <Credentials error={error} newPassword />
      <button type="submit" className={primaryButton} disabled={busy}>
        {busy ? "Creating…" : "Create account"}
      </button>
    </form>
  );
}

function SignInForm({ notice }: { notice: string | null }) {
  const router = useRouter();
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
      router.push(result ? "/me" : "/discover");
    } catch {
      setError({ field: null, text: "Couldn't sign in. Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3" noValidate>
      <p className="text-body-lg">{notice ?? "Your clips, squad and memories come back with your account."}</p>
      <Credentials error={error} newPassword={false} />
      <button type="submit" className={primaryButton} disabled={busy}>
        {busy ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
