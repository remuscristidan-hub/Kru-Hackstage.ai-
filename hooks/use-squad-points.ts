"use client";

import { useEffect, useState } from "react";

export type SquadPoints = { squadId: string; points: number };

// mock: înlocuiește cu supabase.from("squad_points").select("squad_id, points").eq("event_id", eventId) (Backend, lib/supabase)
async function fetchSquadPoints(): Promise<SquadPoints[]> {
  return [
    { squadId: "00000000-0000-0000-0000-000000000021", points: 340 },
    { squadId: "00000000-0000-0000-0000-000000000022", points: 290 },
    { squadId: "00000000-0000-0000-0000-000000000023", points: 180 },
  ];
}

// squad_points e un view, deci nu poate intra în publicația realtime: citim din nou la câteva secunde
const POLL_MS = 5000;

export function useSquadPoints() {
  const [rows, setRows] = useState<SquadPoints[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    const load = () =>
      fetchSquadPoints().then(
        (data) => {
          if (!active) return;
          setRows([...data].sort((a, b) => b.points - a.points));
          setError(false);
        },
        () => active && setError(true),
      );
    load();
    const id = setInterval(load, POLL_MS);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  return { rows, error };
}
