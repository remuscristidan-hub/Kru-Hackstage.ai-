"use client";

import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

// Bara artistului cu cont, pe dashboard (contracte.md, „Artiștii cu cont”): seara de pe scenă și ieșirea din cont.
export type ArtistNight = { id: string; label: string };

// schimbarea serii reîncarcă dashboard-ul pe ?event=; cât rulează un DROP, seara nu se schimbă
export function NightSwitch({ nights, current, disabled }: { nights: ArtistNight[]; current: string; disabled: boolean }) {
  const router = useRouter();
  return (
    <label className="flex min-w-0 items-center gap-2">
      <span className="sr-only">Night on stage</span>
      <select
        value={current}
        disabled={disabled}
        onChange={(e) => router.replace(`/artist?event=${e.target.value}` as Route)}
        className="h-11 max-w-md min-w-0 truncate rounded-full border border-snow/20 bg-black px-4 text-chip text-snow disabled:opacity-60"
      >
        {nights.map((n) => (
          <option key={n.id} value={n.id}>
            {n.label}
          </option>
        ))}
      </select>
    </label>
  );
}

// doar sesiunea de pe laptopul ăsta: contul rămâne
export function SignOutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  return (
    <button
      type="button"
      aria-label="Sign out of your artist account"
      disabled={pending}
      onClick={async () => {
        setPending(true);
        await createClient().auth.signOut({ scope: "local" });
        router.replace("/artist");
        router.refresh();
      }}
      className="flex size-11 shrink-0 items-center justify-center rounded-full border border-snow/20 transition-transform duration-150 ease-out active:scale-90 disabled:opacity-60"
    >
      <LogOut size={18} aria-hidden />
    </button>
  );
}
