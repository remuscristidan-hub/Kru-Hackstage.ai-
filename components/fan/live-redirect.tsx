"use client";

import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useFanProfile } from "@/hooks/use-join-squad";

// /live nu mai e tab (13 dec, 01:50): harta cu SOS e vederea Map din pagina squad-ului tău.
// Linkurile vechi către /live ajung acolo; fără squad, la lista de squad-uri.
export function LiveRedirect() {
  const profile = useFanProfile();
  const router = useRouter();
  useEffect(() => {
    if (profile === undefined) return;
    router.replace((profile?.squadId ? `/squads/${profile.squadId}?view=map` : "/squads") as Route);
  }, [profile, router]);
  return <div className="aspect-4/5 rounded-sheet bg-snow/12" />;
}
