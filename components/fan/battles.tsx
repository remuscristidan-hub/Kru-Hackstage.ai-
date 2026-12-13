"use client";

import { useEffect, useState } from "react";
import { Leaderboard, SoloLeaderboard } from "@/components/fan/leaderboard";
import { useFanProfile } from "@/hooks/use-join-squad";
import { DEMO_EVENT_ID } from "@/lib/db/demo";
import { createClient } from "@/lib/supabase/client";

// clasamentele serii fanului (squad-ul lui sau, solo, evenimentul lui); fără profil, seara demo
export function Battles() {
  const profile = useFanProfile();
  // undefined = profilul nu e încă citit din localStorage: nu arătăm o seară greșită nici o clipă
  const ready = profile !== undefined;
  const eventId = profile?.eventId ?? DEMO_EVENT_ID;
  const [event, setEvent] = useState<{ id: string; name: string; city: string } | null>(null);

  useEffect(() => {
    if (!ready) return;
    let active = true;
    createClient()
      .from("events")
      .select("name, city")
      .eq("id", eventId)
      .maybeSingle()
      .then(({ data }) => active && data && setEvent({ id: eventId, ...data }));
    return () => {
      active = false;
    };
  }, [eventId, ready]);

  return (
    <>
      <header className="flex flex-col gap-1">
        {event?.id === eventId && (
          <p className="text-label text-snow/70 uppercase">
            {event.name} · {event.city}
          </p>
        )}
        <h1 className="font-display text-display-sm">Battles</h1>
      </header>
      {ready && (
        <>
          <Leaderboard eventId={eventId} />
          <SoloLeaderboard eventId={eventId} />
        </>
      )}
    </>
  );
}
