import { notFound } from "next/navigation";
import { JoinForm } from "@/components/fan/join-form";
import { DEMO_SQUADS } from "@/components/fan/demo-squads";

export default async function Page({ params }: PageProps<"/join/[squadId]">) {
  const { squadId } = await params;
  const squadName = DEMO_SQUADS[squadId];
  if (!squadName) notFound();

  return (
    <main className="flex flex-1 flex-col gap-4 px-6 pt-14">
      <p className="text-label uppercase text-ink/70">Sunwave 2027 · Costinești</p>
      <h1 className="font-display text-display-md">
        Join <span className="text-red">{squadName}</span>
      </h1>
      <p className="text-body text-mute-text">Pick a nickname. Then keep this screen open for the DROP.</p>
      <JoinForm squadId={squadId} />
    </main>
  );
}
