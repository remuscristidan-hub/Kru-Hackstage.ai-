"use client";

import { useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import type { FanProfile } from "@/hooks/use-join-squad";
import { measureServerOffset, serverNow } from "@/lib/db/server-clock";
import { createClient } from "@/lib/supabase/client";

export const CLIP_MS = 15_000;
// ce află fanul despre montajul AI: se taie, clipul lui e în el, montajul e gata fără el, sau a picat
export type EditCredit = "cutting" | "used" | "unused" | "failed";
// contracte.md, Ghid §1 (14:35): același calcul pe /drop și pe Me. status = drop_edits.status, lipsă dacă drop-ul nu s-a terminat
export const creditOf = (status: string | undefined, usedInEdit: boolean): EditCredit =>
  status === "failed" ? "failed" : status === "ready" ? (usedInEdit ? "used" : "unused") : "cutting";
// ultimul drop în care fanul a trimis clipul: creditul se vede și după ce închide și redeschide /drop
const LAST_DROP_KEY = "kru.lastDrop";
const VIDEO_BPS = 2_500_000;
// fără limită, un Wi-Fi blocat ținea fanul pe „Sending your clip” la nesfârșit; după timeout apare „Try again”
const CLIPS_TIMEOUT_MS = 20_000;
// 12 MB au urcat în ~24 s la testul din 12 dec, 13:38. Cu zeci de telefoane pe același Wi-Fi, 5 MB pot dura mult mai mult:
// un upload aproape gata nu trebuie oprit, pentru că „Try again” o ia de la zero
const UPLOAD_TIMEOUT_MS = 180_000;
// o citire blocată se oprește, ca reîncercarea să mai aibă timp; prima are 2 s, ca o citire lentă, dar vie, să nu fie tăiată
const CONFIRM_TIMEOUTS_MS = [2_000, 3_000, 4_000];
// un countdown sau un ended pentru un drop pornit acum peste 10 minute e o retrimitere (ended vine la +30 s).
// Marja e mare pentru că offset-ul poate să nu fie încă măsurat, iar un ceas de telefon greșit nu trebuie să piardă un drop real
const STALE_MS = 10 * 60_000;

// canalul drop:{event_id} e public: un countdown sau un ended trimis din consolă nu pornește nimic.
// Credem doar rândul din drops: statusul cerut, evenimentul nostru și starts_at din bază, nu din payload.
// nowMs = ora serverului (serverNow), ca un telefon cu ceasul greșit să nu ignore un drop real
export async function confirmDrop(dropId: unknown, eventId: string, status: "live" | "ended", nowMs: number) {
  if (typeof dropId !== "string") return null;
  // pe Wi-Fi-ul sălii o citire pierdută ar însemna un telefon care nu filmează: reîncercăm de două ori,
  // iar o cerere blocată se oprește singură, ca reîncercarea să mai aibă timp.
  // 22P02 = id care nu e uuid (trimis din consolă): nu se reîncearcă
  for (const timeoutMs of CONFIRM_TIMEOUTS_MS) {
    const { data, error } = await createClient()
      .from("drops")
      .select("id, status, event_id, starts_at")
      .eq("id", dropId)
      .abortSignal(AbortSignal.timeout(timeoutMs))
      .maybeSingle();
    if (!error) {
      if (data?.status !== status || data.event_id !== eventId || !data.starts_at) return null;
      return nowMs - Date.parse(data.starts_at) > STALE_MS ? null : data.starts_at;
    }
    if (error.code === "22P02") return null;
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  return null;
}

type Drop = { dropId: string; startsAt: number };
// missed: filmarea a picat sau drop-ul s-a închis (409) înainte să ajungă clipul; nu mai are ce reîncerca
export type DropPhase = "ready" | "countdown" | "recording" | "uploading" | "sent" | "error" | "rejoin" | "ended" | "missed";
// starea canalului drop:{event_id}: fără el, telefonul nu aude countdown-ul
export type DropLink = "connecting" | "live" | "lost";

const withTimeout = <T,>(promise: PromiseLike<T>, ms: number) =>
  Promise.race([promise, new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), ms))]);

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
// squadId null = fan solo (contract „DROP solo”): clipul intră în solo_points, nu în squad_points
async function uploadClip(dropId: string, squadId: string | null, clip: Blob, ext: string, durationMs: number) {
  const res = await fetch(`/api/drops/${dropId}/clips`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ squad_id: squadId, ext, duration_ms: durationMs }),
    signal: AbortSignal.timeout(CLIPS_TIMEOUT_MS),
  });
  if (!res.ok) throw Object.assign(new Error(`clips ${res.status}`), { status: res.status });
  const { path, token } = (await res.json()) as { path: string; token: string };
  // shortcut: upload-ul abandonat continuă în fundal; un retry face upsert pe același clip, deci nu strică nimic
  const { error } = await withTimeout(
    createClient()
      .storage.from("drop-clips")
      .uploadToSignedUrl(path, token, clip, { contentType: ext === "mp4" ? "video/mp4" : "video/webm" }),
    UPLOAD_TIMEOUT_MS,
  );
  if (error) throw error;
}

export function useDrop(stream: MediaStream | null, profile: FanProfile | null | undefined) {
  const [drop, setDrop] = useState<Drop | null>(null);
  const [phase, setPhase] = useState<DropPhase>("ready");
  const [now, setNow] = useState(0);
  // clipul ține minte drop-ul lui: un retry nu poate urca, în drop-ul curent, clipul altui drop
  const clipRef = useRef<{ dropId: string; blob: Blob; ext: string; durationMs: number } | null>(null);
  const profileId = profile?.profileId;
  const squadId = profile?.squadId;
  const eventId = profile?.eventId;
  // ceasul comun: ora serverului minus ora telefonului; 0 dacă /api/time nu răspunde
  const offsetRef = useRef(0);
  const [link, setLink] = useState<DropLink>("connecting");
  // „Reconnect” și revenirea în aplicație cu canalul pierdut refac abonarea de la zero
  const [channelKey, setChannelKey] = useState(0);
  // realtime-js întoarce canalul vechi dacă are același topic: cel nou se creează abia după ce pleacă cel vechi
  const leavingRef = useRef<Promise<unknown>>(Promise.resolve());
  // ultimul drop confirmat în bază: un ended vechi nu închide drop-ul de acum
  const seenDropRef = useRef<string | null>(null);
  // drop-ul din localStorage se citește după montare, ca randarea de pe server să fie aceeași
  const [lastDropId, setLastDropId] = useState<string | null>(null);

  // Fluxul DROP, pașii 2 și 4: presence („fans ready to film”) doar cu camera pornită, apoi countdown-ul de pe canal
  useEffect(() => {
    if (!stream || !eventId) return;
    let active = true;
    measureServerOffset().then((offset) => (offsetRef.current = offset));
    const supabase = createClient();
    let channel: RealtimeChannel | null = null;
    const join = () => {
      if (!active) return;
      const ch = supabase
        .channel(`drop:${eventId}`)
        .on("broadcast", { event: "countdown" }, ({ payload }) => {
          const dropId = payload?.drop_id;
          confirmDrop(dropId, eventId, "live", serverNow(offsetRef.current)).then((startsAt) => {
            // un drop deja pornit, trimis din nou, nu readuce pe countdown un fan care filmează sau a trimis clipul
            if (!active || !startsAt || seenDropRef.current === dropId) return;
            seenDropRef.current = dropId;
            // „Last DROP” arată doar ultimul drop: un fan care îl ratează pe ăsta nu mai vede creditul celui vechi
            localStorage.removeItem(LAST_DROP_KEY);
            setLastDropId(null);
            setDrop({ dropId, startsAt: Date.parse(startsAt) - offsetRef.current });
            setNow(Date.now());
            setPhase("countdown");
            // fanul se uită la scenă, nu la telefon (iOS Safari nu are vibrate, deci acolo nu se întâmplă nimic)
            navigator.vibrate?.([200, 100, 200]);
          });
        })
        .on("broadcast", { event: "ended" }, ({ payload }) => {
          const dropId = payload?.drop_id;
          confirmDrop(dropId, eventId, "ended", serverNow(offsetRef.current)).then((startsAt) => {
            if (!active || !startsAt || (seenDropRef.current && seenDropRef.current !== dropId)) return;
            // cine a trimis deja clipul rămâne pe „Clip sent”; un upload picat păstrează „Try again”, pentru că /clips
            // primește retry-ul și după /end; restul văd finalul
            const keep: DropPhase[] = ["uploading", "sent", "missed", "error"];
            setPhase((current) => (keep.includes(current) ? current : "ended"));
          });
        })
        .subscribe((status) => {
          // după cleanup, removeChannel trimite CLOSED: nu-l arătăm ca pierdere
          if (!active) return;
          // la fiecare reabonare (și după ce telefonul s-a trezit) presence se trimite din nou
          if (status === "SUBSCRIBED") ch.track({ profile_id: profileId, squad_id: squadId });
          setLink(status === "SUBSCRIBED" ? "live" : "lost");
        });
      channel = ch;
    };
    leavingRef.current.then(join);
    // doar un canal mort se reface; unul care tocmai se conectează („joining”) e lăsat în pace
    const onVisible = () => {
      if (document.visibilityState !== "visible" || !channel) return;
      if (channel.state === "closed" || channel.state === "errored") setChannelKey((k) => k + 1);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      setLink("connecting");
      document.removeEventListener("visibilitychange", onVisible);
      if (channel) leavingRef.current = supabase.removeChannel(channel).catch(() => {});
    };
  }, [stream, eventId, profileId, squadId, channelKey]);

  // Fluxul DROP, pasul 8 (contracte.md, Ghid §1, 14:05): după „clip trimis” urmărim montajul drop-ului,
  // iar la ready citim o dată clipul. AI pune used_in_edit înainte de ready, deci citirea vede valoarea finală.
  // Postgres changes nu se reiau: citim și la SUBSCRIBED și când pagina redevine vizibilă.
  const [credit, setCredit] = useState<{ dropId: string; result: EditCredit } | null>(null);
  useEffect(() => {
    const id = localStorage.getItem(LAST_DROP_KEY);
    if (id) queueMicrotask(() => setLastDropId(id));
  }, []);
  // în timpul unui DROP nou urmărim doar drop-ul curent; altfel, ultimul drop cu clip trimis
  const sentDropId = phase === "sent" ? drop?.dropId : phase === "ready" ? (lastDropId ?? undefined) : undefined;
  useEffect(() => {
    if (!sentDropId || !profileId) return;
    let active = true;
    const supabase = createClient();
    const settle = async (status: string) => {
      if (status !== "ready") return active && setCredit({ dropId: sentDropId, result: creditOf(status, false) });
      const { data } = await supabase
        .from("drop_clips")
        .select("used_in_edit")
        .eq("drop_id", sentDropId)
        .eq("profile_id", profileId)
        .maybeSingle();
      if (active) setCredit({ dropId: sentDropId, result: creditOf(status, !!data?.used_in_edit) });
    };
    const check = () =>
      supabase
        .from("drop_edits")
        .select("status")
        .eq("drop_id", sentDropId)
        .maybeSingle()
        .then(({ data }) => data && settle(data.status));
    // nume unic: la o întoarcere rapidă pe /drop, realtime-js ar da canalul vechi, deja abonat, care nu mai primește nimic
    const channel = supabase
      .channel(`edit:${sentDropId}:${crypto.randomUUID()}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "drop_edits", filter: `drop_id=eq.${sentDropId}` },
        ({ new: edit }) => settle((edit as { status: string }).status),
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") check();
      });
    const onVisible = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onVisible);
      supabase.removeChannel(channel);
    };
  }, [sentDropId, profileId]);

  async function send() {
    if (!drop || !profile || clipRef.current?.dropId !== drop.dropId) return;
    const { blob, ext, durationMs } = clipRef.current;
    setPhase("uploading");
    try {
      await uploadClip(drop.dropId, profile.squadId, blob, ext, durationMs);
      localStorage.setItem(LAST_DROP_KEY, drop.dropId);
      setPhase("sent");
    } catch (err) {
      const status = (err as { status?: number }).status;
      // 401 fără sesiune; 403 nu e în squad, not_at_event sau wrong_event (solo): un join nou le repară pe toate.
      // 409: drop-ul s-a închis fără clipul lui
      setPhase(status === 401 || status === 403 ? "rejoin" : status === 409 ? "missed" : "error");
    }
  }

  useEffect(() => {
    if (phase !== "countdown" && phase !== "recording") return;
    const id = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(id);
  }, [phase]);

  useEffect(() => {
    if (!drop || !stream) return;
    // camera pornită din nou după start (sau după „Clip sent”) nu filmează decalat un drop deja început:
    // clipul ar strica montajul cu mai multe unghiuri
    if (Date.now() > drop.startsAt + 1000) {
      queueMicrotask(() => setPhase((current) => (current === "countdown" ? "missed" : current)));
      return;
    }
    const timer = setTimeout(async () => {
      setPhase("recording");
      navigator.vibrate?.(200);
      const { mimeType, ext } = pickFormat();
      const started = performance.now();
      try {
        const blob = await recordClip(stream, mimeType);
        clipRef.current = { dropId: drop.dropId, blob, ext, durationMs: Math.round(performance.now() - started) };
      } catch {
        setPhase("missed");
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

  return {
    phase,
    secondsLeft,
    retry: send,
    link,
    reconnect: () => setChannelKey((k) => k + 1),
    credit: credit && credit.dropId === sentDropId ? credit.result : null,
  };
}
