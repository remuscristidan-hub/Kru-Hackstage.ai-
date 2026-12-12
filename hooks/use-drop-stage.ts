"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { CLIP_MS, confirmDrop } from "@/hooks/use-drop";
import { measureServerOffset, serverNow } from "@/lib/db/server-clock";
import { createClient } from "@/lib/supabase/client";

// Dashboard-ul artistului (contracte.md, Ghid §2): DROP, countdown, contorul de clipuri, sfârșitul la +30 s și montajul AI.

// Fluxul DROP, pasul 6: dashboard-ul închide drop-ul la starts_at + 30 s
export const END_AFTER_MS = 30_000;
// la reîncărcarea paginii reluăm doar un drop recent; unul de acum o oră nu mai e pe scenă
const RESUME_WINDOW_MS = 10 * 60_000;
const REQUEST_TIMEOUT_MS = 15_000;

export type StagePhase = "idle" | "countdown" | "recording" | "collecting" | "editing" | "ready" | "failed";
export type DropEdit = { status: string; videoPath: string | null; caption: string | null; hashtags: string[] };
export type DropStats = { clips: number; squads: number; soloFans: number; cities: number; secondsToReady: number | null };
export type StageLink = "connecting" | "live" | "lost";

// startsAt e în ora serverului (ms), ca telefoanele și proiectorul să numere aceeași secundă
type Drop = { id: string; startsAt: number };
type EditRow = { status: string; video_path: string | null; caption: string | null; hashtags: string[] | null };

function phaseOf(drop: Drop | null, now: number, edit: DropEdit | null): StagePhase {
  if (!drop) return "idle";
  if (edit?.status === "ready") return "ready";
  if (edit?.status === "failed") return "failed";
  if (now < drop.startsAt) return "countdown";
  if (now < drop.startsAt + CLIP_MS) return "recording";
  if (now < drop.startsAt + END_AFTER_MS) return "collecting";
  return "editing";
}

// PIN-ul de artist (contracte.md, „Ce e nou”, 21:15): cu KRU_ARTIST_PIN pe server, butoanele cer x-kru-artist-pin.
// Stă doar în sessionStorage, nu în cod sau localStorage. Fără variabila pe server, ruta ignoră header-ul
const PIN_KEY = "kru.artistPin";
export class PinNeeded extends Error {}
export const saveArtistPin = (pin: string) => sessionStorage.setItem(PIN_KEY, pin);

// dashboard-ul n-are sesiune: un 401 de la rutele lui înseamnă doar PIN lipsă sau greșit
export async function artistPost(url: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  const pin = sessionStorage.getItem(PIN_KEY);
  if (pin) headers.set("x-kru-artist-pin", pin);
  const res = await fetch(url, { ...init, method: "POST", headers });
  if (res.status === 401) {
    sessionStorage.removeItem(PIN_KEY);
    throw new PinNeeded();
  }
  return res;
}

async function endDrop(dropId: string) {
  const res = await artistPost(`/api/drops/${dropId}/end`, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  // al doilea apel (reîncărcare, alt tab) răspunde 200 cu același drop_edit_id, deci e tot succes
  if (!res.ok) throw new Error(`end ${res.status}`);
  // worker-ul AI ia singur rândurile queued; ruta doar confirmă, deci un eșec aici nu oprește montajul
  fetch("/api/ai/drop-edit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ drop_id: dropId }),
  }).catch(() => {});
}

const toEdit = (row: EditRow): DropEdit => ({
  status: row.status,
  videoPath: row.video_path,
  caption: row.caption,
  hashtags: row.hashtags ?? [],
});

export function useDropStage(eventId: string) {
  const [drop, setDrop] = useState<Drop | null>(null);
  const [now, setNow] = useState(0);
  const [edit, setEdit] = useState<DropEdit | null>(null);
  const [clips, setClips] = useState(0);
  const [stats, setStats] = useState<DropStats | null>(null);
  const [ready, setReady] = useState(0);
  const [link, setLink] = useState<StageLink>("connecting");
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  // /end pleacă doar după ce știm ora serverului: cu ceasul laptopului înainte, un drop reluat ar părea mai vechi decât e
  const [clockReady, setClockReady] = useState(false);
  const [endError, setEndError] = useState(false);
  const [endAttempt, setEndAttempt] = useState(0);
  const [pinNeeded, setPinNeeded] = useState(false);
  // crește la fiecare clip nou și la fiecare schimbare a montajului: leaderboard-ul și rezumatul se recitesc
  const [version, setVersion] = useState(0);
  const offsetRef = useRef(0);
  const dropIdRef = useRef<string | null>(null);
  const endedFor = useRef<string | null>(null);
  // realtime-js întoarce canalul vechi dacă are același topic: cel nou se creează abia după ce pleacă cel vechi (ca pe /drop)
  const leavingRef = useRef<Promise<unknown>>(Promise.resolve());

  // același drop poate veni de trei ori (201, broadcast-ul countdown, reluarea la reîncărcare): îl pornim o singură dată
  const beginDrop = useCallback((id: string, startsAtIso: string) => {
    if (dropIdRef.current === id) return;
    dropIdRef.current = id;
    setDrop({ id, startsAt: Date.parse(startsAtIso) });
    setEdit(null);
    setClips(0);
    setStats(null);
    setEndError(false);
    setNow(serverNow(offsetRef.current));
  }, []);

  // ceasul comun și reluarea unui drop recent (proiectorul reîncărcat în mijlocul drop-ului)
  useEffect(() => {
    let active = true;
    measureServerOffset()
      .then((offset) => {
        offsetRef.current = offset;
        if (!active) return;
        setNow(serverNow(offset));
        setClockReady(true);
        return createClient()
          .from("drops")
          .select("id, status, starts_at")
          .eq("event_id", eventId)
          .neq("status", "armed")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
      })
      .then((result) => {
        const data = result?.data;
        // artistul a apăsat deja DROP: drop-ul de dinainte de reîncărcare nu-l mai înlocuiește
        if (!active || !data?.starts_at || dropIdRef.current) return;
        if (serverNow(offsetRef.current) - Date.parse(data.starts_at) > RESUME_WINDOW_MS) return;
        // un drop deja închis nu mai primește încă un /end
        if (data.status === "ended") endedFor.current = data.id;
        beginDrop(data.id, data.starts_at);
      });
    return () => {
      active = false;
    };
  }, [eventId, beginDrop]);

  // Fluxul DROP, pasul 2: „fans ready to film” = fanii cu presence pe canal (pe /drop, cu camera pornită).
  // Dashboard-ul doar ascultă: nu intră în presence, deci nu se numără singur. Prinde și un DROP pornit din alt tab
  useEffect(() => {
    let active = true;
    const supabase = createClient();
    let channel: RealtimeChannel | null = null;
    leavingRef.current.then(() => {
      if (!active) return;
      const ch = supabase.channel(`drop:${eventId}`);
      ch.on("presence", { event: "sync" }, () => {
        const fans = Object.values(ch.presenceState<{ profile_id?: string }>())
          .flat()
          .map((p) => p.profile_id);
        // un fan cu două tab-uri deschise se numără o dată
        setReady(new Set(fans.filter(Boolean)).size);
      })
        .on("broadcast", { event: "countdown" }, ({ payload }) => {
          // canalul e public: pe proiector ajunge doar un drop live al evenimentului, cu ora din bază
          const dropId = payload?.drop_id;
          confirmDrop(dropId, eventId, "live").then((startsAt) => active && startsAt && beginDrop(dropId, startsAt));
        })
        .subscribe((status) => active && setLink(status === "SUBSCRIBED" ? "live" : "lost"));
      channel = ch;
    });
    return () => {
      active = false;
      if (channel) leavingRef.current = supabase.removeChannel(channel).catch(() => {});
    };
  }, [eventId, beginDrop]);

  // ceasul de pe scenă: un tic la 250 ms ține cifra în aceeași secundă cu telefoanele
  const phase = phaseOf(drop, now, edit);
  const ticking = phase === "countdown" || phase === "recording" || phase === "collecting";
  useEffect(() => {
    if (!ticking) return;
    const id = setInterval(() => setNow(serverNow(offsetRef.current)), 250);
    return () => clearInterval(id);
  }, [ticking]);

  // pasul 6: la starts_at + 30 s, o singură dată pe drop. „Try again” reface apelul
  useEffect(() => {
    if (!clockReady || phase !== "editing" || !drop || endedFor.current === drop.id) return;
    endedFor.current = drop.id;
    endDrop(drop.id).catch((err) => {
      endedFor.current = null;
      if (err instanceof PinNeeded) setPinNeeded(true);
      setEndError(true);
    });
  }, [clockReady, phase, drop, endAttempt]);

  // contorul „clips in”: numărăm din nou la fiecare INSERT (un retry e upsert, deci nu dublează)
  // și montajul: processing, apoi ready cu video_path, caption și hashtags. Fiecare abonare pe canalul ei
  useEffect(() => {
    if (!drop) return;
    let active = true;
    const supabase = createClient();
    const filter = `drop_id=eq.${drop.id}`;
    // topic unic: la o remontare rapidă (StrictMode în dev) canalul vechi încă pleacă și ar fi refolosit
    const tag = crypto.randomUUID();
    const countClips = () =>
      supabase
        .from("drop_clips")
        .select("id", { count: "exact", head: true })
        .eq("drop_id", drop.id)
        // răspunsurile pot veni în altă ordine decât cererile: contorul doar crește (beginDrop îl pune pe 0 la fiecare drop)
        .then(({ count }) => active && count !== null && setClips((c) => Math.max(c, count)));
    const readEdit = () =>
      supabase
        .from("drop_edits")
        .select("status, video_path, caption, hashtags")
        .eq("drop_id", drop.id)
        .maybeSingle()
        .then(({ data }) => active && data && setEdit(toEdit(data)));

    const clipsChannel = supabase
      .channel(`clips:${drop.id}:${tag}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "drop_clips", filter }, () => {
        countClips();
        setVersion((v) => v + 1);
      })
      .subscribe((status) => status === "SUBSCRIBED" && countClips());
    const editChannel = supabase
      .channel(`edit:${drop.id}:${tag}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "drop_edits", filter }, ({ new: row }) => {
        if (row && "status" in row) setEdit(toEdit(row as EditRow));
        setVersion((v) => v + 1);
      })
      .subscribe((status) => status === "SUBSCRIBED" && readEdit());
    // postgres changes nu se reiau: laptopul de la proiector adormit nu mai vede update-urile, deci recitim la revenire
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      countClips();
      readEdit();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onVisible);
      supabase.removeChannel(clipsChannel);
      supabase.removeChannel(editChannel);
    };
  }, [drop]);

  // pasul 8: rezumatul din drop_stats, doar după ready (seconds_to_ready există doar atunci)
  const dropId = drop?.id;
  const editReady = edit?.status === "ready";
  useEffect(() => {
    if (!dropId || !editReady) return;
    let active = true;
    createClient()
      .from("drop_stats")
      .select("clips, squads, solo_fans, cities, seconds_to_ready")
      .eq("drop_id", dropId)
      .maybeSingle()
      .then(({ data }) => {
        if (!active || !data) return;
        setStats({ clips: data.clips ?? 0, squads: data.squads ?? 0, soloFans: data.solo_fans ?? 0, cities: data.cities ?? 0, secondsToReady: data.seconds_to_ready });
      });
    return () => {
      active = false;
    };
  }, [dropId, editReady, version]);

  // pasul 3: POST /api/drops. 409 = rulează deja un drop (dublu-click, alt tab): îl urmărim pe acela
  const start = useCallback(async () => {
    setStarting(true);
    setStartError(null);
    try {
      const res = await artistPost("/api/drops", {
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event_id: eventId }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      const body = (await res.json()) as { drop_id?: string; starts_at?: string | null };
      if ((res.status !== 201 && res.status !== 409) || !body.drop_id || !body.starts_at) throw new Error(`drops ${res.status}`);
      // 409 cu drop-ul de pe scenă: serverul îl mai ține 30 s de la start, deci apăsarea n-a pornit nimic nou
      if (res.status === 409 && body.drop_id === dropIdRef.current) {
        setStartError("The last DROP is still closing. Press again in a few seconds.");
        return;
      }
      beginDrop(body.drop_id, body.starts_at);
    } catch (err) {
      // fără PIN nu pornește nimic: apăsarea de dinainte de show doar cere PIN-ul
      if (err instanceof PinNeeded) {
        setPinNeeded(true);
        setStartError("Enter the artist PIN, then press DROP.");
      } else setStartError("Couldn't start the DROP. Check the connection and press again.");
    } finally {
      setStarting(false);
    }
  }, [eventId, beginDrop]);

  const retryEnd = useCallback(() => {
    setEndError(false);
    setEndAttempt((n) => n + 1);
  }, []);

  // PIN-ul salvat: /end picat din lipsa lui se reia singur; DROP-ul îl apasă din nou artistul
  const savePin = useCallback(
    (pin: string) => {
      saveArtistPin(pin);
      setPinNeeded(false);
      setStartError(null);
      if (endError) retryEnd();
    },
    [endError, retryEnd],
  );

  // secundele rămase pe scenă: countdown-ul până la start, apoi cele 15 s de filmare
  const target = !drop ? 0 : phase === "countdown" ? drop.startsAt : drop.startsAt + CLIP_MS;
  const secondsLeft = Math.max(0, Math.ceil((target - now) / 1000));
  // bara de la „collecting”: cât a trecut din cele 15 s de după filmare, până la /end
  const collected = drop ? Math.min(1, Math.max(0, (now - drop.startsAt - CLIP_MS) / (END_AFTER_MS - CLIP_MS))) : 0;

  return {
    phase,
    secondsLeft,
    collected,
    clips,
    edit,
    stats,
    ready,
    link,
    version,
    start,
    starting,
    startError,
    endError,
    retryEnd,
    dropId: drop?.id ?? null,
    pinNeeded,
    needPin: () => setPinNeeded(true),
    savePin,
  };
}
