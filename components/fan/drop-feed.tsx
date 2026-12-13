import { formatEventDate } from "@/components/fan/event-date";
import { MontageList } from "@/components/fan/montage-list";
import { RetryButton } from "@/components/fan/retry-button";
import { createClient } from "@/lib/supabase/server";

// shortcut: primele 20, fără paginare; cu mai multe seri, paginare pe starts_at
const LIMIT = 20;

// Toate montajele AI gata, de la toate serile kru, cele mai noi DROP-uri primele. Watermark-ul kru
// („made with kru · AI edit”) e ars în video de worker (scripts/ai/drop_worker.py, --tier free).
export async function DropFeed() {
  const supabase = await createClient();
  // doar serile kru (fără created_by), ca „Last DROP” din Discover: o seară pusă de un artist cu cont nu ajunge
  // la toți fanii fără review. drop_edits e unul pe drop, deci vine ca obiect.
  const { data, error } = await supabase
    .from("drops")
    .select("id, starts_at, events!inner(name, city, created_by), artists(name), drop_edits!inner(status, video_path, poster_path)")
    .is("events.created_by", null)
    .eq("drop_edits.status", "ready")
    .not("drop_edits.video_path", "is", null)
    .not("starts_at", "is", null)
    .order("starts_at", { ascending: false })
    .limit(LIMIT);

  if (error) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-body font-semibold text-pink">Couldn&apos;t load the DROP videos.</p>
        <RetryButton />
      </div>
    );
  }

  const montages = data.flatMap((d) =>
    d.drop_edits?.video_path && d.starts_at
      ? [
          {
            id: d.id,
            title: `${d.events.name} · ${d.events.city}`,
            meta: [formatEventDate(d.starts_at), d.artists?.name].filter(Boolean).join(" · "),
            url: supabase.storage.from("drop-edits").getPublicUrl(d.drop_edits.video_path).data.publicUrl,
            poster: d.drop_edits.poster_path
              ? supabase.storage.from("drop-edits").getPublicUrl(d.drop_edits.poster_path).data.publicUrl
              : undefined,
          },
        ]
      : [],
  );

  if (montages.length === 0) {
    return <p className="text-body text-snow/70">No DROP videos yet. They show up here after a night.</p>;
  }
  return <MontageList montages={montages} />;
}
