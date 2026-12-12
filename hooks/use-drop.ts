"use client";

import { useEffect, useRef, useState } from "react";
import type { FanProfile } from "@/hooks/use-join-squad";
import { measureServerOffset } from "@/lib/db/server-clock";
import { createClient } from "@/lib/supabase/client";

export const CLIP_MS = 15_000;
const VIDEO_BPS = 2_500_000;

type Drop = { dropId: string; startsAt: number };
export type DropPhase = "ready" | "countdown" | "recording" | "uploading" | "sent" | "error" | "rejoin" | "ended";

// iOS Safari scoate mp4, Chrome webm. Contractul le acceptă pe amândouă.
function pickFormat() {
  const mimeType =
    ["video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].find((t) =>
      MediaRecorder.isTypeSupported(t),
    ) ?? "";
  return { mimeType, ext: mimeType.startsWith("video/mp4") ? "mp4" : "webm" };
}

function recordClip(stream: MediaStream, mimeType: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const recorder = new MediaRecorder(stream, { ...(mimeType && { mimeType }), videoBitsPerSecond: VIDEO_BPS });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data);
    recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType }));
    recorder.onerror = () => reject(new Error("recorder failed"));
    recorder.start(1000);
    setTimeout(() => recorder.state !== "inactive" && recorder.stop(), CLIP_MS);
  });
}

// Fluxul DROP, pasul 5: rândul din drop_clips + signed URL, apoi fișierul direct în Storage.
// Fanul vine din cookie-ul sesiunii anonime, deci body-ul nu are profile_id.
async function uploadClip(dropId: string, squadId: string, clip: Blob, ext: string, durationMs: number) {
  const res = await fetch(`/api/drops/${dropId}/clips`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ squad_id: squadId, ext, duration_ms: durationMs }),
  });
  if (!res.ok) throw Object.assign(new Error(`clips ${res.status}`), { status: res.status });
  const { path, token } = (await res.json()) as { path: string; token: string };
  const { error } = await createClient()
    .storage.from("drop-clips")
    .uploadToSignedUrl(path, token, clip, { contentType: ext === "mp4" ? "video/mp4" : "video/webm" });
  if (error) throw error;
}

export function useDrop(stream: MediaStream | null, profile: FanProfile | null | undefined) {
  const [drop, setDrop] = useState<Drop | null>(null);
  const [phase, setPhase] = useState<DropPhase>("ready");
  const [now, setNow] = useState(0);
  const clipRef = useRef<{ blob: Blob; ext: string; durationMs: number } | null>(null);
  const profileId = profile?.profileId;
  const squadId = profile?.squadId;
  const eventId = profile?.eventId;
  // ceasul comun: ora serverului minus ora telefonului; 0 dacă /api/time nu răspunde
  const offsetRef = useRef(0);

  // Fluxul DROP, pașii 2 și 4: presence („fans ready to film”) doar cu camera pornită, apoi countdown-ul de pe canal
  useEffect(() => {
    if (!stream || !eventId) return;
    measureServerOffset().then((offset) => (offsetRef.current = offset));
    const supabase = createClient();
    const channel = supabase
      .channel(`drop:${eventId}`)
      .on("broadcast", { event: "countdown" }, ({ payload }) => {
        const { drop_id, starts_at } = payload as { drop_id: string; starts_at: string };
        setDrop((current) => (current?.dropId === drop_id ? current : { dropId: drop_id, startsAt: Date.parse(starts_at) - offsetRef.current }));
        setNow(Date.now());
        setPhase("countdown");
      })
      .on("broadcast", { event: "ended" }, () =>
        // cine a trimis deja clipul rămâne pe „Clip sent”; restul văd finalul
        setPhase((current) => (current === "uploading" || current === "sent" ? current : "ended")),
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") channel.track({ profile_id: profileId, squad_id: squadId });
      });
    return () => {
      supabase.removeChannel(channel);
    };
  }, [stream, eventId, profileId, squadId]);

  // Fluxul DROP, pasul 8: AI pune used_in_edit = true pe clipurile care au intrat în montajul final
  const [editedDropId, setEditedDropId] = useState<string | null>(null);
  useEffect(() => {
    if (!profileId) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`clips:${profileId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "drop_clips", filter: `profile_id=eq.${profileId}` },
        ({ new: clip }) => {
          const { drop_id, used_in_edit } = clip as { drop_id: string; used_in_edit: boolean };
          if (used_in_edit) setEditedDropId(drop_id);
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [profileId]);

  async function send() {
    if (!drop || !profile || !clipRef.current) return;
    const { blob, ext, durationMs } = clipRef.current;
    setPhase("uploading");
    try {
      await uploadClip(drop.dropId, profile.squadId, blob, ext, durationMs);
      setPhase("sent");
    } catch (err) {
      const status = (err as { status?: number }).status;
      // 401 fără sesiune, 403 nu e în squad: un join nou le repară pe amândouă. 409: drop-ul s-a terminat
      setPhase(status === 401 || status === 403 ? "rejoin" : status === 409 ? "ended" : "error");
    }
  }

  useEffect(() => {
    if (phase !== "countdown" && phase !== "recording") return;
    const id = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(id);
  }, [phase]);

  useEffect(() => {
    if (!drop || !stream) return;
    const timer = setTimeout(async () => {
      setPhase("recording");
      const { mimeType, ext } = pickFormat();
      const started = performance.now();
      try {
        const blob = await recordClip(stream, mimeType);
        clipRef.current = { blob, ext, durationMs: Math.round(performance.now() - started) };
      } catch {
        setPhase("error");
        return;
      }
      await send();
    }, Math.max(0, drop.startsAt - Date.now()));
    return () => clearTimeout(timer);
    // send citește drop și profile din același render; nu vrem să repornim filmarea când se schimbă
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drop, stream]);

  const secondsLeft = drop
    ? Math.max(0, Math.ceil(((phase === "countdown" ? drop.startsAt : drop.startsAt + CLIP_MS) - now) / 1000))
    : 0;

  return { phase, secondsLeft, retry: send, inFinalEdit: !!drop && editedDropId === drop.dropId };
}
