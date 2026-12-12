import { LiveMap } from "@/components/fan/live-map";

export default function Page() {
  return (
    <>
      <header className="flex items-center gap-3">
        <h1 className="font-display text-display-sm">Live</h1>
        {/* punctul bate în ritmul DROP-ului (2,4 s), ca REC-ul și punctele live din restul aplicației */}
        <span aria-hidden className="size-3 animate-beat rounded-full bg-pink" />
      </header>
      <LiveMap />
    </>
  );
}
