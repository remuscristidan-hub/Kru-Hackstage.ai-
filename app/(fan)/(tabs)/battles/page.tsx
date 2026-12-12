import { Leaderboard, SoloLeaderboard } from "@/components/fan/leaderboard";
import { DEMO_EVENT_ID } from "@/lib/db/demo";
import { createClient } from "@/lib/supabase/server";

export default async function Page() {
  const supabase = await createClient();
  const { data: event } = await supabase.from("events").select("name, city").eq("id", DEMO_EVENT_ID).maybeSingle();

  return (
    <>
      <header className="flex flex-col gap-1">
        {event && (
          <p className="text-label text-snow/70 uppercase">
            {event.name} · {event.city}
          </p>
        )}
        <h1 className="font-display text-display-sm">Battles</h1>
      </header>
      <Leaderboard eventId={DEMO_EVENT_ID} />
      <SoloLeaderboard eventId={DEMO_EVENT_ID} />
    </>
  );
}
