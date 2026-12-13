"use client";

import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Check, Plus } from "lucide-react";
import { CountUp } from "@/components/fan/count-up";
import { hasAccount } from "@/hooks/use-join-squad";
import { createClient } from "@/lib/supabase/client";

// Follow pe pagina artistului (contracte.md, „Artiștii cu cont”): artist_follows, doar rândurile tale (RLS), doar cu cont.
// Numărul de fani vine din GET /api/artists/[id]/followers (fanii nu se văd unul pe altul în bază).
type State = { followers: number; following: boolean };

export function ArtistFollow({ artistId, handle, own }: { artistId: string; handle: string; own: boolean }) {
  const router = useRouter();
  const [state, setState] = useState<State | null>(null);
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/artists/${artistId}/followers`, { cache: "no-store" });
      if (!res.ok) return;
      const body = (await res.json()) as State;
      setState({ followers: body.followers, following: body.following });
    } catch {
      // fără număr, butonul rămâne; încercăm din nou la revenire
    }
  }, [artistId]);

  useEffect(() => {
    // prima citire după montare, ca la celelalte liste din aplicație (fără date de server pentru follow)
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load() pune starea după fetch
    load();
    const onVisible = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [load]);

  async function toggle() {
    setProblem(null);
    const supabase = createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const user = session?.user;
    // fără cont: fluxul de cont, apoi înapoi aici
    if (!hasAccount(user)) {
      router.push(`/account?next=${encodeURIComponent(`/a/${handle}`)}` as Route);
      return;
    }
    // un cont de artist nu urmărește (nu e cont de fan; baza îl refuză oricum)
    if (user?.app_metadata?.kru_artist === true) {
      setProblem("Artist accounts can't follow. Use your fan account.");
      return;
    }
    const following = state?.following ?? false;
    setPending(true);
    // optimist: cifra și butonul se schimbă pe loc, apoi recitim
    setState((cur) => (cur ? { followers: Math.max(0, cur.followers + (following ? -1 : 1)), following: !following } : cur));
    const { error } = following
      ? await supabase.from("artist_follows").delete().eq("artist_id", artistId).eq("profile_id", user!.id)
      : await supabase.from("artist_follows").insert({ artist_id: artistId, profile_id: user!.id });
    // 23505: îl urmăreai deja (alt tab)
    if (error && error.code !== "23505") setProblem("Couldn't update. Try again.");
    await load();
    setPending(false);
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-4">
        <p className="flex flex-col">
          <span className="font-display text-title-sm tabular-nums">{state ? <CountUp value={state.followers} from={0} /> : "–"}</span>
          <span className="text-label text-snow/70 uppercase">{state?.followers === 1 ? "fan" : "fans"}</span>
        </p>
        {!own && (
          <button
            type="button"
            onClick={toggle}
            disabled={pending}
            aria-pressed={state?.following ?? false}
            className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full px-6 text-button font-bold transition duration-150 ease-out active:scale-97 disabled:opacity-60 ${state?.following ? "border border-snow/20 text-snow" : "bg-lime text-ink"}`}
          >
            {state?.following ? <Check size={18} aria-hidden /> : <Plus size={18} aria-hidden />}
            {state?.following ? "Following" : "Follow"}
          </button>
        )}
      </div>
      {problem && (
        <p role="alert" className="animate-shake text-body font-semibold text-pink">
          {problem}
        </p>
      )}
    </div>
  );
}
