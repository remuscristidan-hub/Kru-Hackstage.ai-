import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { FestivalMap } from "@/components/fan/festival-map";
import { FESTIVAL_MAP_EVENT_ID } from "@/components/fan/festival-zones";
import { createClient } from "@/lib/supabase/server";

// Harta 3D a festivalului: deocamdată există doar pentru Driftline, restul evenimentelor dau 404
export default async function Page({ params }: PageProps<"/discover/[eventId]/map">) {
  const { eventId } = await params;
  if (eventId !== FESTIVAL_MAP_EVENT_ID) notFound();
  const supabase = await createClient();
  const { data: e } = await supabase.from("events").select("name, venue, city").eq("id", eventId).maybeSingle();
  if (!e) notFound();

  return (
    <>
      <header className="flex flex-col gap-2">
        <Link
          href={`/discover/${eventId}`}
          aria-label="Back to the event"
          className="flex size-11 items-center justify-center rounded-full border border-pink"
        >
          <ArrowLeft size={20} aria-hidden />
        </Link>
        <p className="text-label text-snow/70 uppercase">
          {e.name} · {e.city}
        </p>
        <h1 className="font-display text-display-sm">
          {e.venue} <span className="text-lime">map</span>.
        </h1>
      </header>
      <FestivalMap eventId={eventId} />
    </>
  );
}
