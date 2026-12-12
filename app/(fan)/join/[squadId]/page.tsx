import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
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
        <Link
          href={`/discover/${squad.event_id}`}
          aria-label="Back to squads"
          className="flex size-11 items-center justify-center rounded-full border border-pink transition-transform duration-150 ease-out active:scale-90"
        >
          <ArrowLeft size={20} aria-hidden />
        </Link>
        <p className="text-label text-snow/70 uppercase">
          {squad.events.name} · {squad.events.city}
        </p>
        <h1 className="font-display text-display-sm">
          Join your <span className="text-lime">squad</span> before the drop.
        </h1>
      </header>
      {/* momentul ecranului: cardul vine din teanc, apoi stickerul se lipește. Clase CSS: pagina e randată pe server */}
      <section className="relative flex animate-deal flex-col gap-3 rounded-card bg-pink p-5 text-black" style={{ animationDelay: "100ms" }}>
        <p className="text-label uppercase">{squad.artists ? `${squad.artists.name} · Main stage` : "Main stage"}</p>
        <SquadName name={squad.name} />
        <p className="text-body-lg">Make your account, then keep the DROP screen open.</p>
        <JoinForm target={{ squadId: squad.id, eventId: squad.event_id, squadName: squad.name, artistName: squad.artists?.name ?? null }} />
        <span
          className="absolute -top-3 right-4 -rotate-6 animate-stamp rounded-sticker bg-lime px-3 py-1.5 text-chip font-bold text-ink uppercase"
          style={{ animationDelay: "450ms" }}
        >
          +10 per clip
        </span>
      </section>
    </main>
  );
}
