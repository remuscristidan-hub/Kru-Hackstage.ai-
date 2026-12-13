import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { CreateSquad } from "@/components/fan/create-squad";
import { formatEventDate, isAhead } from "@/components/fan/event-date";
import { createClient } from "@/lib/supabase/server";

// Fanul își face un squad la seara asta (POST /api/squads). La o seară trecută, doar mesajul
export default async function Page({ params }: PageProps<"/discover/[eventId]/squad/new">) {
  const { eventId } = await params;
  const supabase = await createClient();
  // un ID care nu e uuid dă eroare de la Postgres, deci tot 404
  const { data: e } = await supabase.from("events").select("name, city, starts_at, ends_at").eq("id", eventId).maybeSingle();
  if (!e) notFound();

  return (
    <div className="flex flex-col gap-4">
      <header className="flex animate-rise flex-col gap-2">
        <Link
          href={`/discover/${eventId}`}
          aria-label="Back to the night"
          className="flex size-11 items-center justify-center rounded-full border border-snow/20 transition-transform duration-150 active:scale-90"
        >
          <ArrowLeft size={20} aria-hidden />
        </Link>
        <p className="text-label text-snow/70 uppercase">
          {e.name} · {e.city}
        </p>
        <h1 className="font-display text-display-sm">
          Start your <span className="text-lime">squad</span>.
        </h1>
      </header>
      {isAhead(e.ends_at) ? (
        <CreateSquad eventId={eventId} eventLabel={`${formatEventDate(e.starts_at)} · ${e.name}`} />
      ) : (
        <p className="font-display text-title-sm">This night is over.</p>
      )}
    </div>
  );
}
