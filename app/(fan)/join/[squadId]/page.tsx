import { notFound } from "next/navigation";
import { JoinForm } from "@/components/fan/join-form";
import { DEMO_SQUADS } from "@/components/fan/demo-squads";
import { SquadName } from "@/components/fan/squad-name";

export default async function Page({ params }: PageProps<"/join/[squadId]">) {
  const { squadId } = await params;
  const squadName = DEMO_SQUADS[squadId];
  if (!squadName) notFound();

  return (
    <main className="flex flex-1 flex-col gap-4 px-6 pt-14 pb-8">
      <header className="flex flex-col gap-2">
        <p className="text-label text-snow/70 uppercase">Sunwave 2027 · Costinești</p>
        <h1 className="font-display text-display-sm">
          Join your <span className="text-lime">squad</span> before the drop.
        </h1>
      </header>
      <section className="flex flex-col gap-3 rounded-card bg-pink p-5 text-ink">
        <p className="text-label uppercase">Tonight · Main stage</p>
        <SquadName name={squadName} />
        <p className="text-body-lg">Pick a nickname, then keep the DROP screen open.</p>
        <JoinForm squadId={squadId} />
      </section>
    </main>
  );
}
