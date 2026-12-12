"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { primaryButton } from "@/components/fan/fan-button";
import { savePendingJoin, useFanProfile, useJoinSquad, type JoinTarget } from "@/hooks/use-join-squad";

// numele și @username-ul se aleg în fluxul de cont (primul pas), nu aici
export function JoinForm({ target }: { target: JoinTarget }) {
  const router = useRouter();
  const { join, pending, error, needsSignIn } = useJoinSquad(target);
  const current = useFanProfile();
  // un fan e într-un singur squad: îi spunem înainte că îl lasă pe cel vechi
  const leaving = current?.squadId && current.squadId !== target.squadId ? current.squadName : null;

  async function onJoin() {
    const result = await join();
    // aplicația merge doar cu cont: fără el, fanul trece întâi prin /account, apoi intră în squad
    if (result) router.push(result === "account" ? "/account" : "/drop");
  }

  // după sign-in, fanul intră direct în squad-ul de pe pagina asta
  const signInHref = "/account?signin=1";
  const rememberTarget = () => savePendingJoin(target);

  return (
    <div className="flex flex-col gap-3">
      {error && (
        <p role="alert" className="text-body font-semibold">
          {error}
        </p>
      )}
      {leaving && <p className="text-body font-semibold">You&apos;ll leave {leaving}.</p>}
      {needsSignIn ? (
        <Link href={signInHref} onClick={rememberTarget} className={primaryButton}>
          Sign in
        </Link>
      ) : (
        <button type="button" onClick={onJoin} className={primaryButton} disabled={pending}>
          {pending ? "Joining…" : current?.hasAccount ? (target.squadId ? "Join squad" : "Film solo") : "Make your account"}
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
