import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { JoinForm } from "@/components/fan/join-form";
import { createClient } from "@/lib/supabase/server";

// Join solo (contract „DROP solo”, punctul 1): fanul filmează fără squad, cu clasament separat
export default async function Page({ params }: PageProps<"/join/event/[eventId]">) {
  const { eventId } = await params;
  const supabase = await createClient();
  // un ID care nu e uuid dă eroare de la Postgres, deci tot 404
  const { data: event } = await supabase
    .from("events")
    .select("id, name, city, event_artists(billing, artists(name))")
    .eq("id", eventId)
    .order("billing", { referencedTable: "event_artists" })
    .maybeSingle();
  if (!event) notFound();
  const headliner = event.event_artists[0]?.artists.name ?? null;

  return (
    <main className="flex flex-1 flex-col gap-4 px-6 pt-14 pb-8">
      <header className="flex flex-col gap-2">
        <Link
          href={`/discover/${event.id}`}
          aria-label="Back to squads"
          className="flex size-11 items-center justify-center rounded-full border border-pink"
        >
          <ArrowLeft size={20} aria-hidden />
        </Link>
        <p className="text-label text-snow/70 uppercase">
          {event.name} · {event.city}
        </p>
        <h1 className="font-display text-display-sm">
          Film the drop <span className="text-lime">solo</span>.
        </h1>
      </header>
      <section className="flex flex-col gap-3 rounded-card bg-pink p-5 text-black">
        <p className="text-label uppercase">No squad needed</p>
        <p className="text-body-lg">Every clip you send is +10 on the solo leaderboard. Pick a nickname, make your account, then keep the DROP screen open.</p>
        <JoinForm target={{ squadId: null, eventId: event.id, squadName: null, artistName: headliner }} />
      </section>
    </main>
  );
}
