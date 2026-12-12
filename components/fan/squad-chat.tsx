"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowUp } from "lucide-react";
import { Input } from "@/components/ui/input";
import { primaryButton } from "@/components/fan/fan-button";
import { enter, exit } from "@/components/fan/motion";
import { useFanProfile } from "@/hooks/use-join-squad";
import { createClient } from "@/lib/supabase/client";

type Message = { id: string; body: string; profile_id: string; created_at: string };

const MAX_BODY = 500;
// RLS refuză insert-ul când sesiunea anonimă a expirat: atunci doar un join nou repară
const RLS_DENIED = "42501";

// adaugă fără dubluri și în ordine: mesajul tău vine o dată din insert și încă o dată din realtime,
// iar la revenirea în aplicație recitim ultimele 50 peste ce aveam deja
const merge = (current: Message[] | null, incoming: Message[]) => {
  const byId = new Map((current ?? []).map((m) => [m.id, m]));
  for (const m of incoming) byId.set(m.id, m);
  // Date.parse, nu comparație de text: Postgres taie zerourile de la final („…09+00” vs „…09.5+00”)
  return [...byId.values()].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || a.id.localeCompare(b.id));
};

const nearEnd = () => window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 200;

// mock: înlocuiește cu ChatBubble / Composer din components/brand (Design+Pitch)
export function SquadChat({ squadId, handles }: { squadId: string; handles: Record<string, string> }) {
  const profile = useFanProfile();
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  // doar pentru animație: aceeași eroare de lungime de două ori nu remontează <p>-ul, deci shake-ul cere cheie nouă
  const [shake, setShake] = useState(0);
  const [sessionLost, setSessionLost] = useState(false);
  const [sending, setSending] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // derulăm la ultimul mesaj doar la prima încărcare, la mesajul tău sau când ești deja jos;
  // altfel cine citește mai sus e tras în jos la fiecare mesaj nou
  const stickToEnd = useRef(true);
  const isMember = profile?.squadId === squadId;
  // motion/react oprește singur transform-urile la reduced motion, dar nu și opacitatea
  const reduce = useReducedMotion();

  useEffect(() => {
    let active = true;
    const supabase = createClient();
    // ultimele 50; atBottom: dacă fanul era deja jos, rămâne jos și după ce vin mesajele pierdute
    const load = (atBottom: boolean) =>
      supabase
        .from("messages")
        .select("id, body, profile_id, created_at")
        .eq("squad_id", squadId)
        .order("created_at", { ascending: false })
        .limit(50)
        .then(({ data, error }) => {
          if (!active) return;
          setLoadError(!!error);
          if (!data) return;
          if (atBottom) stickToEnd.current = true;
          setMessages((current) => merge(current, data));
        });
    queueMicrotask(() => load(true));
    const channel = supabase
      // nume unic la fiecare montare: comutatorul Chat | Photos remontează chatul înainte ca removeChannel (asincron) să termine
      .channel(`messages:${squadId}:${crypto.randomUUID()}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `squad_id=eq.${squadId}` },
        ({ new: msg }) => {
          stickToEnd.current = stickToEnd.current || nearEnd();
          setMessages((current) => merge(current, [msg as Message]));
        },
      )
      // ce a venit între prima citire și abonare se recitește aici
      .subscribe((status) => status === "SUBSCRIBED" && load(nearEnd()));
    // postgres changes nu se reiau: ce a venit cât telefonul era blocat se recitește la revenire
    const onVisible = () => document.visibilityState === "visible" && load(nearEnd());
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onVisible);
      supabase.removeChannel(channel);
    };
  }, [squadId, attempt]);

  useEffect(() => {
    if (!messages || !stickToEnd.current) return;
    endRef.current?.scrollIntoView({ block: "end" });
    stickToEnd.current = false;
  }, [messages]);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = String(new FormData(form).get("body") ?? "").trim();
    if (!body || !profile || sending) return;
    if (body.length > MAX_BODY) {
      setSendError(`Keep it under ${MAX_BODY} characters.`);
      setShake((n) => n + 1);
      return;
    }
    setSending(true);
    setSendError(null);
    const { data, error } = await createClient()
      .from("messages")
      .insert({ squad_id: squadId, profile_id: profile.profileId, body })
      .select("id, body, profile_id, created_at")
      .single();
    setSending(false);
    inputRef.current?.focus();
    if (error) {
      setSessionLost(error.code === RLS_DENIED);
      setSendError(error.code === RLS_DENIED ? "Your session ran out." : "Message not sent. Check your connection and send again.");
      return;
    }
    form.reset();
    stickToEnd.current = true;
    setMessages((current) => merge(current, [data]));
  }

  return (
    <section aria-label="Squad chat" className="flex flex-col gap-3">
      {/* comutatorul Chat | Photos de deasupra spune deja unde ești */}
      <h2 className="sr-only">Chat</h2>

      {messages === null ? (
        loadError ? (
          <>
            <p role="alert" className="text-body font-semibold text-pink">
              Couldn&apos;t load the chat.
            </p>
            <button className={primaryButton} onClick={() => (setLoadError(false), setAttempt((n) => n + 1))}>
              Try again
            </button>
          </>
        ) : (
          <div className="flex flex-col gap-2" aria-hidden>
            <div className="h-16 w-3/5 rounded-tile bg-snow/12" />
            <div className="h-16 w-2/5 self-end rounded-tile bg-snow/12" />
          </div>
        )
      ) : (
        <>
          {messages.length === 0 && (
            <div className="flex animate-fade-in flex-col gap-1">
              <p className="font-display text-title-sm">No messages yet.</p>
              <p className="text-body text-snow/70">Say hi to your squad.</p>
            </div>
          )}
          {/* lista se montează o dată cu prima încărcare: mesajele de atunci apar pe loc (initial={false}),
              doar cele venite după intră animat: ale tale din dreapta, ale celorlalți din stânga.
              Doar transform și opacitate, deci derularea la ultimul mesaj vede deja locul final */}
          <ol aria-live="polite" aria-relevant="additions" className="flex animate-fade-in flex-col gap-1 empty:hidden">
            <AnimatePresence initial={false}>
              {messages.map((m, i) => {
                const mine = m.profile_id === profile?.profileId;
                // mesajele la rând ale aceluiași om fac un grup: numele doar pe primul, colțurile dintre ele mai mici
                const first = messages[i - 1]?.profile_id !== m.profile_id;
                const last = messages[i + 1]?.profile_id !== m.profile_id;
                const handle = handles[m.profile_id] ?? "Someone";
                const shape = mine
                  ? `self-end origin-bottom-right bg-lime text-ink ${first ? "" : "rounded-tr-sticker"} ${last ? "" : "rounded-br-sticker"}`
                  : `self-start origin-bottom-left bg-ink ${first ? "" : "rounded-tl-sticker"} ${last ? "" : "rounded-bl-sticker"}`;
                return (
                  <motion.li
                    key={m.id}
                    initial={reduce ? false : { opacity: 0, x: mine ? 24 : -24, y: 12, scale: 0.96 }}
                    animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
                    exit={{ opacity: 0, transition: exit }}
                    transition={enter}
                    className={`flex max-w-4/5 flex-col gap-1 rounded-tile px-4 py-3 ${first && i > 0 ? "mt-2" : ""} ${shape}`}
                  >
                    {mine ? (
                      <span className="sr-only">You:</span>
                    ) : first ? (
                      <span className="text-chip font-bold text-snow/70">{handle}</span>
                    ) : (
                      <span className="sr-only">{handle}:</span>
                    )}
                    <span className="text-body break-words">{m.body}</span>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ol>
        </>
      )}
      {/* scroll-mb-40: ultimul mesaj rămâne deasupra composer-ului și a tab bar-ului */}
      <div ref={endRef} className="scroll-mb-40" />

      {sendError && (
        // se remontează la fiecare eroare: la trimitere sendError trece prin null, la lungime crește shake
        <p key={shake} role="alert" className="animate-shake text-body font-semibold text-pink">
          {sendError}{" "}
          {sessionLost && (
            <Link href={`/join/${squadId}`} className="underline">
              Join again
            </Link>
          )}
        </p>
      )}

      {isMember ? (
        // lipit de tab bar, pe fundal plin: mesajele nu se mai văd prin fanta de dedesubt
        <form onSubmit={onSubmit} aria-busy={sending} className="sticky bottom-tab-bar flex gap-2 bg-black py-3">
          <Input
            ref={inputRef}
            name="body"
            aria-label="Message"
            placeholder="Message your squad"
            maxLength={MAX_BODY}
            autoComplete="off"
            enterKeyHint="send"
            className="h-12 flex-1 rounded-full border-ink bg-snow px-4 text-base text-ink focus-visible:border-ink focus-visible:ring-pink"
          />
          <button
            type="submit"
            aria-label="Send message"
            disabled={sending}
            // fără asta, tap-ul pe Send ia focusul din input și iOS închide tastatura după fiecare mesaj
            onPointerDown={(e) => e.preventDefault()}
            onMouseDown={(e) => e.preventDefault()}
            className="relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-lime text-ink transition-transform duration-150 active:scale-90 disabled:opacity-60 motion-reduce:transition-none"
          >
            {/* la trimitere săgeata zboară în sus, un punct bate cât răspunde baza, apoi săgeata revine de jos.
                Doar transform: la reduced motion se schimbă pe loc */}
            <AnimatePresence mode="popLayout" initial={false}>
              {sending ? (
                <motion.span key="wait" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0, transition: exit }} transition={enter} className="flex">
                  <span className="size-2 animate-beat rounded-full bg-ink" />
                </motion.span>
              ) : (
                <motion.span key="send" initial={{ y: 20 }} animate={{ y: 0 }} exit={{ y: -20, transition: exit }} transition={enter} className="flex">
                  <ArrowUp size={20} aria-hidden />
                </motion.span>
              )}
            </AnimatePresence>
          </button>
        </form>
      ) : (
        profile !== undefined && (
          <Link href={`/join/${squadId}`} className={primaryButton}>
            Join this squad to chat
          </Link>
        )
      )}
    </section>
  );
}
