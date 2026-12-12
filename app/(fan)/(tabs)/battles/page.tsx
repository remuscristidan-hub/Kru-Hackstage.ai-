import { Leaderboard } from "@/components/fan/leaderboard";

export default function Page() {
  return (
    <>
      <header className="flex flex-col gap-1">
        <p className="text-label uppercase text-ink/70">Sunwave 2027 · Costinești</p>
        <h1 className="font-display text-display-sm">Battles</h1>
      </header>
      <Leaderboard />
    </>
  );
}
