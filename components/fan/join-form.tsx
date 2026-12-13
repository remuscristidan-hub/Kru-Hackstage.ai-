"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { LogOut } from "lucide-react";
import { primaryButton } from "@/components/fan/fan-button";
import { JoinCelebration } from "@/components/fan/join-celebration";
import { demoAccount } from "@/hooks/use-account";
import { clearPendingJoin, savePendingJoin, useFanProfile, useJoinSquad, type JoinTarget } from "@/hooks/use-join-squad";

// numele și @username-ul se aleg în fluxul de cont (primul pas), nu aici
export function JoinForm({ target }: { target: JoinTarget }) {
  const router = useRouter();
  const { join, pending, error, needsSignIn } = useJoinSquad(target);
  const current = useFanProfile();
  // un fan e într-un singur squad: îi spunem înainte că îl lasă pe cel vechi
  const leaving = current?.squadId && current.squadId !== target.squadId ? current.squadName : null;

  // intrarea a reușit: momentul cu confetti, apoi /drop (pregătit între timp)
  const [joined, setJoined] = useState(false);
  const toDrop = useCallback(() => router.push("/drop"), [router]);
  // contul demo se face acum: butonul rămâne pe „Joining…”
  const [entering, setEntering] = useState(false);

  async function onJoin() {
    let result = await join();
    if (result === "account") {
      // jurizarea (contracte.md §18): cât e pornit KRU_DEMO_FANS, juratul din QR primește pe loc contul demo și intră direct
      setEntering(true);
      if (await demoAccount()) {
        result = await join();
        // fanul are acum cont: fluxul de cont nu mai trebuie să-l bage în squad (și nici după un „Squad full”)
        if (result !== "account") clearPendingJoin();
      }
      setEntering(false);
    }
    if (!result) return;
    // aplicația merge doar cu cont: fără el, fanul trece întâi prin /account, apoi intră în squad
    if (result === "account") return router.push("/account");
    router.prefetch("/drop");
    setJoined(true);
  }

  // după sign-in, fanul intră direct în squad-ul de pe pagina asta
  const signInHref = "/account?signin=1";
  const rememberTarget = () => savePendingJoin(target);

  return (
    <div className="flex flex-col gap-3">
      {joined && <JoinCelebration squadName={target.squadName} onDone={toDrop} />}
      {/* key: o eroare nouă scutură din nou */}
      {error && (
        <p key={error} role="alert" className="animate-shake text-body font-semibold">
          {error}
        </p>
      )}
      {leaving && (
        <p className="flex animate-rise items-center gap-2 rounded-tile bg-ink px-4 py-3 text-body font-semibold text-snow">
          <LogOut size={18} aria-hidden className="shrink-0 text-lime" />
          <span>You&apos;ll leave {leaving}.</span>
        </p>
      )}
      {needsSignIn ? (
        <Link href={signInHref} onClick={rememberTarget} className={primaryButton}>
          Sign in
        </Link>
      ) : (
        <button type="button" onClick={onJoin} className={primaryButton} disabled={pending || entering}>
          {pending || entering ? "Joining…" : current?.hasAccount ? (target.squadId ? "Join squad" : "Film solo") : "Make your account"}
        </button>
      )}
      {/* telefon nou sau date șterse de Safari: fără asta, fanul cu cont ar primi un al doilea profil anonim */}
      {!current?.hasAccount && !needsSignIn && (
        <Link
          href={signInHref}
          onClick={rememberTarget}
          className="inline-flex min-h-11 items-center justify-center text-body font-semibold underline"
        >
          I have an account
        </Link>
      )}
    </div>
  );
}
