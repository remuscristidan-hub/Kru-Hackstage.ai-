"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Lock } from "lucide-react";
import { outlineButton } from "@/components/fan/fan-button";
import { formatEventDate } from "@/components/fan/event-date";
import { createClient } from "@/lib/supabase/client";

// Memories pe Me (contracte.md, pasul 10 și Ghid §8): clipul tău dintr-un DROP, deschis la 21 de zile.
// Fără push și fără realtime: lista se citește la deschidere și când aplicația redevine vizibilă.
type Memory = {
  id: string;
  drop_id: string;
  event: { id: string; name: string; city: string } | null;
  dropped_at: string | null;
  seen_at: string | null;
  clip_url: string | null;
};
type Memories = { memories: Memory[]; locked: { count: number; next_unlock_at: string | null } };

const EMPTY: Memories = { memories: [], locked: { count: 0, next_unlock_at: null } };
// linkurile la clipuri expiră în 10 minute: la o eroare de video cerem lista din nou, dar nu în buclă
const REFETCH_AFTER_MS = 30_000;
const VISIBLE_REFETCH_MS = 5 * 60_000;

async function fetchMemories(): Promise<Memories> {
  const res = await fetch("/api/me/memories", { cache: "no-store" });
  // fără sesiune nu avem ce arăta; Me are deja intrarea în cont
  if (res.status === 401) return EMPTY;
  if (!res.ok) throw new Error(`memories ${res.status}`);
  return res.json();
}

export function MyMemories() {
  const [data, setData] = useState<Memories | null>(null);
  const [failed, setFailed] = useState(false);
  const [montages, setMontages] = useState<Record<string, string>>({});
  const fetchedAt = useRef(0);
  const request = useRef(0);

  const load = useCallback(() => {
    fetchedAt.current = Date.now();
    // doar ultimul răspuns contează: unul vechi ar aduce înapoi linkuri vechi sau „NEW” pe un memory văzut
    const id = ++request.current;
    return fetchMemories().then(
      (memories) => id === request.current && (setData(memories), setFailed(false)),
      () => id === request.current && setFailed(true),
    );
  }, []);

  useEffect(() => {
    load();
    // linkuri noi = video-ul o ia de la capăt; la o revenire rapidă în aplicație nu s-a deblocat nimic nou
    const onVisible = () => document.visibilityState === "visible" && Date.now() - fetchedAt.current > VISIBLE_REFETCH_MS && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [load]);

  // clip_url null = fișierul n-a ajuns: arătăm montajul public al drop-ului, dacă e gata
  const missing = (data?.memories ?? []).filter((m) => !m.clip_url).map((m) => m.drop_id).join(",");
  useEffect(() => {
    if (!missing) return;
    let active = true;
    const supabase = createClient();
    supabase
      .from("drop_edits")
      .select("drop_id, video_path")
      .in("drop_id", missing.split(","))
      .eq("status", "ready")
      .then(({ data: edits, error }) => {
        if (!active || error) return;
        const bucket = supabase.storage.from("drop-edits");
        setMontages(
          Object.fromEntries(
            edits.filter((e) => e.video_path).map((e) => [e.drop_id, bucket.getPublicUrl(e.video_path!).data.publicUrl]),
          ),
        );
      });
    return () => {
      active = false;
    };
  }, [missing]);

  function markSeen(memory: Memory) {
    if (memory.seen_at) return;
    const seenAt = new Date().toISOString();
    setData((d) => d && { ...d, memories: d.memories.map((m) => (m.id === memory.id ? { ...m, seen_at: seenAt } : m)) });
    // fanul poate schimba doar seen_at, și doar pe memories lui deblocate (RLS)
    createClient()
      .from("memories")
      .update({ seen_at: seenAt })
      .eq("id", memory.id)
      .then(({ error }) => error && console.warn("marking the memory as seen failed", error));
  }

  if (failed && !data) {
    return (
      <section aria-labelledby="memories" className="flex flex-col gap-2">
        <h2 id="memories" className="text-label text-snow/70 uppercase">
          Memories
        </h2>
        <p role="alert" className="text-body font-semibold text-pink">
          Couldn&apos;t load your memories.
        </p>
        <button className={outlineButton} onClick={load}>
          Try again
        </button>
      </section>
    );
  }
  if (!data || (data.memories.length === 0 && data.locked.count === 0)) return null;

  const { count, next_unlock_at: next } = data.locked;

  return (
    <section aria-labelledby="memories" className="flex flex-col gap-3">
      <h2 id="memories" className="text-label text-snow/70 uppercase">
        Memories
      </h2>
      {count > 0 && next && (
        <p className="flex items-center gap-3 rounded-tile border border-pink p-4 text-body">
          <Lock size={20} aria-hidden className="shrink-0 text-lime" />
          <span>
            {count === 1
              ? `Your memory opens on ${formatEventDate(next)}.`
              : `${count} memories are locked. The next one opens on ${formatEventDate(next)}.`}
          </span>
        </p>
      )}
      <ul className="flex flex-col gap-6">
        {data.memories.map((m) => {
          const src = m.clip_url ?? montages[m.drop_id];
          return (
            <li key={m.id} className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-3">
                <h3 className="truncate font-display text-title-sm">{m.event?.name ?? "DROP"}</h3>
                {!m.seen_at && (
                  <span className="shrink-0 -rotate-4 rounded-sticker bg-lime px-3 py-1.5 text-chip font-bold text-ink">NEW</span>
                )}
              </div>
              <p className="text-body-sm text-snow/70">
                {[m.event?.city, m.dropped_at && `Filmed ${formatEventDate(m.dropped_at)}`].filter(Boolean).join(" · ")}
              </p>
              {src ? (
                <>
                  {!m.clip_url && (
                    // Art. 9.2: conținutul generat de AI are eticheta „AI edit”
                    <p className="flex items-center gap-2 text-body-sm text-snow/70">
                      <span className="rounded-sticker bg-lime px-2 py-1 text-chip font-bold text-ink">AI edit</span>
                      Your clip didn&apos;t arrive. Here&apos;s the DROP&apos;s edit.
                    </p>
                  )}
                  <video
                    src={src}
                    aria-label={`${m.event?.name ?? "DROP"} memory`}
                    controls
                    playsInline
                    preload="metadata"
                    onPlay={() => markSeen(m)}
                    onError={() => m.clip_url && Date.now() - fetchedAt.current > REFETCH_AFTER_MS && load()}
                    className="aspect-4/5 w-full rounded-tile bg-ink object-contain"
                  />
                </>
              ) : (
                <p className="text-body text-snow/70">Your clip didn&apos;t arrive, and the DROP&apos;s edit isn&apos;t ready yet.</p>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
