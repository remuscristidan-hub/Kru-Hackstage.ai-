import { AiChip } from "@/components/fan/ai-chip";

// un montaj gata (drop_edits.video_path, bucket public drop-edits): titlul, rândul de sub el, linkul public
// și, opțional, posterul (drop_edits.poster_path, contracte.md §17)
export type Montage = { id: string; title: string; meta: string; url: string; poster?: string };

// Montajele AI ca listă de video-uri 9:16: pe pagina artistului (DROPs) și pe Hype (toate serile)
export function MontageList({ montages }: { montages: Montage[] }) {
  return (
    <ul role="list" className="flex flex-col gap-4">
      {montages.map((m) => (
        <li key={m.id} className="flex flex-col gap-2">
          <div className="relative overflow-hidden rounded-card bg-black">
            {/* cu poster, video-ul nu se cere până la tap (Wi-Fi-ul sălii); fără, #t=0.1: Safari arată primul cadru doar cu un timp de start */}
            {m.poster ? (
              <video src={m.url} poster={m.poster} controls playsInline preload="none" className="aspect-9/16 w-full object-cover" />
            ) : (
              <video src={`${m.url}#t=0.1`} controls playsInline preload="metadata" className="aspect-9/16 w-full object-cover" />
            )}
            {/* montajul e tăiat de AI: eticheta stă pe video (Art. 9.2), discretă, ca pe afișe */}
            <AiChip what="edit" className="absolute top-3 left-3" />
          </div>
          <p className="flex flex-col">
            <span className="text-body font-bold">{m.title}</span>
            <span className="text-body-sm text-snow/70">{m.meta}</span>
          </p>
        </li>
      ))}
    </ul>
  );
}
