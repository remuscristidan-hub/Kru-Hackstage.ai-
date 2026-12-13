import { DropFeed } from "@/components/fan/drop-feed";
import { Hype } from "@/components/fan/hype";
import { HypeViewSwitch } from "@/components/fan/view-switch";

// Hype: provocarea serii sau, la ?view=drops, montajele AI ale tuturor serilor, cele mai noi primele
export default async function Page({ searchParams }: PageProps<"/hype">) {
  const drops = (await searchParams).view === "drops";
  return (
    <>
      <h1 className="font-display text-display-sm">Hype</h1>
      <HypeViewSwitch challenge={!drops} />
      {/* ca pe Friends: template.tsx nu se reface la ?view=, deci conținutul nou intră cu un fade */}
      <div key={drops ? "drops" : "challenge"} className="flex animate-fade-in flex-col gap-4">
        {drops ? <DropFeed /> : <Hype />}
      </div>
    </>
  );
}
