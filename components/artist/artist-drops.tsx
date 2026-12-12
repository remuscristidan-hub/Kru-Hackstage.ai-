"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Download } from "lucide-react";
import { CopyPost } from "@/components/artist/copy-post";
import { outlineButton } from "@/components/fan/fan-button";
import { staggerDelay } from "@/components/fan/motion";
import { createClient } from "@/lib/supabase/client";

// Montajele gata ale artistului (contracte.md, Ghid §14): toate DROP-urile cu video, nu doar cel de acum.
// Rezerva pentru prejurizare: montajul de la repetiție rămâne aici și după reîncărcare.
type Montage = {
  dropId: string;
  startsAt: string | null;
  event: string;
  videoPath: string;
  text: string;
  stats: { clips: number; squads: number; soloFans: number; cities: number; secondsToReady: number | null } | null;
};

const ERROR = "text-body font-semibold text-pink";

export function ArtistDrops({ artistId }: { artistId: string }) {
  const [montages, setMontages] = useState<Montage[] | null>(null);
  const [failed, setFailed] = useState(false);
  // un răspuns întârziat nu suprascrie unul mai nou
  const latest = useRef(0);

  const load = useCallback(async () => {
    const n = ++latest.current;
    const supabase = createClient();
    const { data, error } = await supabase
      .from("drops")
      .select("id, starts_at, events(name, city), drop_edits(status, video_path, caption, hashtags, ready_at)")
      .eq("artist_id", artistId)
      .order("starts_at", { ascending: false });
    if (n !== latest.current) return;
    if (error) return setFailed(true);
    // doar montajele gata și cu video (cele de test de la 13:38 și 14:27 sunt ready, dar fără video)
    const ready = data.filter((d) => d.drop_edits?.status === "ready" && d.drop_edits.video_path);
    const ids = ready.map((d) => d.id);
    const { data: stats } = ids.length
      ? await supabase.from("drop_stats").select("drop_id, clips, squads, solo_fans, cities, seconds_to_ready").in("drop_id", ids)
      : { data: [] };
    if (n !== latest.current) return;
    setMontages(
      ready.map((d) => {
        const edit = d.drop_edits!;
        const s = stats?.find((row) => row.drop_id === d.id);
        return {
          dropId: d.id,
          startsAt: d.starts_at,
          event: d.events ? `${d.events.name} · ${d.events.city}` : "",
          videoPath: edit.video_path!,
          text: [edit.caption, ...(edit.hashtags ?? []).map((h) => `#${h}`)].filter(Boolean).join(" "),
          // rezumatul e doar un plus: fără el, cardul rămâne cu video-ul și textul
          stats: s
            ? { clips: s.clips ?? 0, squads: s.squads ?? 0, soloFans: s.solo_fans ?? 0, cities: s.cities ?? 0, secondsToReady: s.seconds_to_ready }
            : null,
        };
      }),
    );
    setFailed(false);
  }, [artistId]);

  // un montaj nou apare fără reîncărcare: la orice UPDATE pe drop_edits recitim lista; la SUBSCRIBED și la revenire la fel
  useEffect(() => {
    const supabase = createClient();
    const sub = supabase
      .channel(`edits:artist:${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "drop_edits" }, () => load())
      .subscribe((status) => status !== "CLOSED" && load());
    const onVisible = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      supabase.removeChannel(sub);
    };
  }, [load]);

  if (failed && !montages) {
    return (
      <div className="flex animate-rise flex-col items-start gap-3">
        <p role="alert" className={`animate-shake ${ERROR}`}>
          Couldn&apos;t load your drops.
        </p>
        <button className={`${outlineButton} w-auto`} onClick={load}>
          Try again
        </button>
      </div>
    );
  }
  if (!montages) {
    return (
      <div aria-label="Loading your drops" className="grid gap-6 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="aspect-9/16 rounded-card bg-snow/12" />
        ))}
      </div>
    );
  }
  if (montages.length === 0) {
    return (
      <div className="flex animate-rise flex-col gap-2">
        <p className="font-display text-title">No AI edits yet.</p>
        <p className="text-body-lg text-snow/70">They show up here after each DROP.</p>
      </div>
    );
  }

  // la prima afișare cardurile se împart pe rând (stagger); un montaj nou, venit live, intră singur, primul
  return (
    <ul className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
      {montages.map((m, i) => (
        <MontageCard key={m.dropId} montage={m} index={i} />
      ))}
    </ul>
  );
}

function MontageCard({ montage, index }: { montage: Montage; index: number }) {
  const bucket = createClient().storage.from("drop-edits");
  const url = bucket.getPublicUrl(montage.videoPath).data.publicUrl;
  const downloadUrl = bucket.getPublicUrl(montage.videoPath, { download: "kru-drop.mp4" }).data.publicUrl;
  // întârzierea de la primul render: când lista se recitește, un card mutat nu-și reia intrarea
  const [delay] = useState(() => staggerDelay(index) * 1000);
  const when = montage.startsAt
    ? new Date(montage.startsAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Bucharest" })
    : null;
  const s = montage.stats;
  const facts = s
    ? [
        `${s.clips} clips`,
        `${s.squads} squads`,
        ...(s.soloFans > 0 ? [`${s.soloFans} solo`] : []),
        ...(s.cities > 0 ? [`${s.cities} cities`] : []),
        ...(s.secondsToReady !== null ? [`ready in ${Math.round(s.secondsToReady)}s`] : []),
      ]
    : [];

  return (
    <li style={{ animationDelay: `${delay}ms` }} className="flex animate-deal flex-col gap-4 rounded-card border border-pink p-6">
      <div className="relative">
        {/* montajul AI iese 1080×1920 (scripts/ai/kru_edit.py) */}
        <video src={url} controls playsInline preload="metadata" className="aspect-9/16 w-full rounded-tile bg-ink object-cover" />
        {/* Art. 9.2: conținutul generat de AI are eticheta „AI edit”; se lipește după ce cardul a ajuns pe loc */}
        <span
          style={{ animationDelay: `${delay + 250}ms` }}
          className="absolute top-3 left-3 -rotate-4 animate-stamp rounded-sticker bg-lime px-3 py-1.5 text-chip font-bold text-ink"
        >
          AI edit
        </span>
      </div>
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-title-sm">{montage.event}</h2>
        {when && <p className="text-body text-snow/70">DROP · {when}</p>}
      </div>
      {facts.length > 0 && (
        <ul aria-label="DROP summary" className="flex flex-wrap gap-2">
          {facts.map((fact) => (
            <li key={fact} className="rounded-full border border-snow/20 px-3 py-1.5 text-chip tabular-nums">
              {fact}
            </li>
          ))}
        </ul>
      )}
      {montage.text && (
        <div className="flex flex-col gap-2">
          {/* Art. 9.2: și textul e scris de AI */}
          <span className="-rotate-4 self-start rounded-sticker bg-lime px-3 py-1.5 text-chip font-bold text-ink">AI text</span>
          <p className="text-body-lg break-words">{montage.text}</p>
        </div>
      )}
      <div className="mt-auto flex flex-col gap-3">
        {montage.text && <CopyPost text={montage.text} />}
        <a href={downloadUrl} download="kru-drop.mp4" className={outlineButton}>
          <Download size={20} aria-hidden />
          Download
        </a>
      </div>
    </li>
  );
}
