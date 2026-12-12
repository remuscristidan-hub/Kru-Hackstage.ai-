"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export type SquadMember = { id: string; handle: string };

// membrii squad-ului, în ordinea intrării; null cât se încarcă sau fără squad
export function useSquadMembers(squadId: string | null | undefined) {
  const [members, setMembers] = useState<SquadMember[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!squadId) return;
    let active = true;
    createClient()
      .from("squad_members")
      .select("joined_at, profiles(id, handle)")
      .eq("squad_id", squadId)
      .order("joined_at")
      .then(({ data, error }) => {
        if (!active) return;
        setError(!!error);
        setMembers((data ?? []).map((m) => m.profiles));
      });
    return () => {
      active = false;
    };
  }, [squadId]);

  return { members, error };
}
