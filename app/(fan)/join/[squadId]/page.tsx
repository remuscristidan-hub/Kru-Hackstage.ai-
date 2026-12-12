import { notFound } from "next/navigation";
import { JoinForm } from "@/components/fan/join-form";
import { SquadName } from "@/components/fan/squad-name";
import { createClient } from "@/lib/supabase/server";

export default async function Page({ params }: PageProps<"/join/[squadId]">) {
  const { squadId } = await params;
  const supabase = await createClient();
  // un ID care nu e uuid dă eroare de la Postgres, deci tot 404
  const { data: squad } = await supabase
    .from("squads")
    .select("id, name, event_id, events(name, city), artists(name)")
    .eq("id", squadId)
    .maybeSingle();
  if (!squad) notFound();

  return (
    <main className="flex flex-1 flex-col gap-4 px-6 pt-14 pb-8">
      <header className="flex flex-col gap-2">
        <p className="text-label text-snow/70 uppercase">
          {squad.events.name} · {squad.events.city}
        </p>
        <h1 className="font-display text-display-sm">
          Join your <span className="text-lime">squad</span> before the drop.
        </h1>
      </header>
      <section className="flex flex-col gap-3 rounded-card bg-pink p-5 text-ink">
        <p className="text-label uppercase">{squad.artists ? `${squad.artists.name} · Main stage` : "Main stage"}</p>
        <SquadName name={squad.name} />
        <p className="text-body-lg">Pick a nickname, then keep the DROP screen open.</p>
        <JoinForm target={{ squadId: squad.id, eventId: squad.event_id, squadName: squad.name, artistName: squad.artists?.name ?? null }} />
      </section>
    </main>
  );
}
