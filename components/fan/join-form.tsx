"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { primaryButton } from "@/components/fan/fan-button";
import { Input } from "@/components/ui/input";
import { savePendingJoin, useFanProfile, useJoinSquad, type JoinTarget } from "@/hooks/use-join-squad";

export function JoinForm({ target }: { target: JoinTarget }) {
  const router = useRouter();
  const { join, pending, error, needsSignIn } = useJoinSquad(target);
  // trimis înapoi de pe /drop (sesiune expirată), fanul nu-și mai scrie numele încă o dată
  const current = useFanProfile();
  const nickname = current?.nickname ?? "";
  // un fan e într-un singur squad: îi spunem înainte că îl lasă pe cel vechi
  const leaving = current?.squadId && current.squadId !== target.squadId ? current.squadName : null;

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nickname = new FormData(event.currentTarget).get("nickname");
    const result = await join(typeof nickname === "string" ? nickname : "");
    // aplicația merge doar cu cont: fără el, fanul trece întâi prin /account, apoi intră în squad
    if (result) router.push(result === "account" ? "/account" : "/drop");
  }

  // după sign-in, fanul intră direct în squad-ul de pe pagina asta
  const signInHref = "/account?signin=1";
  const rememberTarget = () => savePendingJoin(target);

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3" noValidate>
      <label htmlFor="nickname" className="text-label uppercase">
        Your nickname
      </label>
      <Input
        className="h-12 rounded-input border-ink bg-snow px-4 text-base text-ink focus-visible:border-black focus-visible:ring-black"
        // key: defaultValue se aplică doar la montare, iar profilul din localStorage vine după hidratare
        key={nickname}
        defaultValue={nickname}
        id="nickname"
        name="nickname"
        autoComplete="nickname"
        autoCapitalize="words"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="go"
        placeholder="e.g. nightowl"
        // peste 20 apare mesajul din validateNickname, nu o tăiere tăcută a textului lipit
        maxLength={24}
        required
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? "nickname-error" : undefined}
      />
      {error && (
        <p id="nickname-error" role="alert" className="text-body font-semibold">
          {error}
        </p>
      )}
      {leaving && <p className="text-body font-semibold">You&apos;ll leave {leaving}.</p>}
      {needsSignIn ? (
        <Link href={signInHref} onClick={rememberTarget} className={primaryButton}>
          Sign in
        </Link>
      ) : (
        <button type="submit" className={primaryButton} disabled={pending}>
          {pending ? "Joining…" : current?.hasAccount ? (target.squadId ? "Join squad" : "Film solo") : "Continue"}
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
    </form>
  );
}
