"use client";

import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, Clock, Search, UserCheck, UserPlus, X } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { CountUp } from "@/components/fan/count-up";
import { outlineButton } from "@/components/fan/fan-button";
import { initials } from "@/components/fan/initials";
import { enter, exit, staggerDelay } from "@/components/fan/motion";
import { useMyId } from "@/hooks/use-join-squad";
import { createClient } from "@/lib/supabase/client";

// Prietenii, în afara squad-urilor (contracte.md, Ghid §12), doar cu cont. Lista o dă serverul; relația o schimbă
// tot el: POST /api/friends trimite sau acceptă, DELETE /api/friends/[id] refuză, retrage sau scoate.
type Card = { profile_id: string; handle: string; full_name: string | null; photo_url: string | null };
type Relation = "none" | "friends" | "pending_out" | "pending_in";
type Lists = { friends: Card[]; incoming: Card[]; outgoing: Card[] };

const ERROR = "text-body font-semibold text-pink";
// apăsarea, ca pe butoanele mari (fan-button.ts)
const PRESS = "transition-transform duration-150 ease-out active:scale-97 motion-reduce:active:scale-100 disabled:opacity-60";
const GO = `flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-lime px-4 text-chip font-semibold text-ink ${PRESS}`;
const SOFT = `flex min-h-11 shrink-0 items-center justify-center rounded-full border border-pink px-4 text-chip ${PRESS}`;
// la reduced motion, opacitatea și blur-ul sar direct la final (MotionConfig oprește doar transform-urile și layout-ul)
const INSTANT = { duration: 0 };

export function Friends() {
  const router = useRouter();
  const me = useMyId();
  // răspunsurile întârziate nu suprascriu unul mai nou (o cerere acceptată nu reapare ca nouă)
  const latest = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  const [lists, setLists] = useState<Lists | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{ q: string; list: (Card & { relation: Relation })[] } | null>(null);
  const [searchFailed, setSearchFailed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [searchTick, setSearchTick] = useState(0);
  // prima listă intră pe rând; ce vine după (o cerere nouă, un prieten acceptat) apare la locul lui
  const [firstLists, setFirstLists] = useState<Lists | null>(null);
  if (lists && !firstLists) setFirstLists(lists);
  const intro = lists !== null && lists === firstLists;

  const toAccount = useCallback(
    () => router.replace(`/account?next=${encodeURIComponent(location.pathname + location.search)}` as Route),
    [router],
  );

  // fără cont (sau cont neterminat): 401 sau 403 account_required → fluxul de cont, apoi înapoi aici
  const call = useCallback(
    async (url: string, init?: RequestInit) => {
      const res = await fetch(url, { cache: "no-store", ...init });
      const reason = res.status === 403 ? (await res.clone().json().catch(() => ({}))).reason : null;
      if (res.status === 401 || reason === "account_required") {
        toAccount();
        throw new Error("account required");
      }
      if (!res.ok) throw new Error(`${url} ${res.status}`);
      return res.json();
    },
    [toAccount],
  );

  const load = useCallback(() => {
    const n = ++latest.current;
    return call("/api/friends").then(
      (body: Lists) => n === latest.current && (setLists(body), setFailed(false)),
      () => n === latest.current && setFailed(true),
    );
  }, [call]);

  // cererile primite și ale tale, live: la orice schimbare recitim lista (evenimentul n-are linkuri)
  useEffect(() => {
    if (!me) return;
    const supabase = createClient();
    const sub = supabase
      // nume unic la fiecare montare: removeChannel e asincron, iar același nume ar întoarce canalul vechi, deja abonat
      .channel(`friends:${me}:${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "friendships", filter: `addressee_id=eq.${me}` }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "friendships", filter: `requester_id=eq.${me}` }, () => load())
      // DELETE-ul (cerere refuzată sau retrasă, prieten scos) are în `old` doar id-ul (cheia primară din 13 dec, 01:30),
      // deci nu trece de filtrele de mai sus: îl ascultăm nefiltrat și recitim lista. Nu află nimic despre alții.
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "friendships" }, () => load())
      .subscribe((status) => status !== "CLOSED" && load());
    const onVisible = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      supabase.removeChannel(sub);
    };
  }, [me, load]);

  // căutarea pornește de la 2 caractere, la 300 ms după ultima tastă
  const q = query.trim();
  useEffect(() => {
    if (q.length < 2) return;
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      call(`/api/friends/search?q=${encodeURIComponent(q)}`, { signal: ctrl.signal }).then(
        (body) => (setResults({ q, list: body.results }), setSearchFailed(false)),
        () => !ctrl.signal.aborted && setSearchFailed(true),
      );
    }, 300);
    return () => (clearTimeout(timer), ctrl.abort());
  }, [q, call, searchTick]);

  async function act(id: string, method: "POST" | "DELETE") {
    setBusy(id);
    setActionError(null);
    try {
      await (method === "POST"
        ? call("/api/friends", { method, headers: { "content-type": "application/json" }, body: JSON.stringify({ profile_id: id }) })
        : call(`/api/friends/${id}`, { method }));
      await load();
      setSearchTick((n) => n + 1);
    } catch {
      setActionError("That didn't work. Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  }

  const remove = (card: Card) => window.confirm(`Remove @${card.handle} from your friends?`) && act(card.profile_id, "DELETE");
  const shown = q.length >= 2 && results?.q === q ? results.list : null;

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="find-friends" className="flex flex-col gap-3">
        <label id="find-friends" htmlFor="friend-search" className="text-label text-snow/70 uppercase">
          Find friends
        </label>
        {/* ca în Discover: lupa în câmp și un buton de ștergere care merge și pe iPhone (cel nativ apare doar pe Chrome) */}
        <div className="relative">
          <Search size={20} aria-hidden className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-snow/70" />
          <Input
            ref={input}
            id="friend-search"
            type="search"
            value={query}
            onChange={(e) => (setQuery(e.target.value), setSearchFailed(false))}
            placeholder="Username or name"
            maxLength={24}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="h-12 rounded-input border-snow/20 bg-ink pr-12 pl-12 text-base text-snow placeholder:text-snow/70 [&::-webkit-search-cancel-button]:hidden"
          />
          <AnimatePresence initial={false}>
            {query && (
              <motion.button
                key="clear"
                type="button"
                aria-label="Clear search"
                onClick={() => (setQuery(""), setSearchFailed(false), input.current?.focus())}
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.6, transition: exit }}
                transition={enter}
                className="absolute top-0 right-0 flex size-12 items-center justify-center"
              >
                <X size={18} aria-hidden />
              </motion.button>
            )}
          </AnimatePresence>
        </div>
        <div aria-live="polite">
          {searchFailed ? (
            <p className={ERROR}>Couldn&apos;t search. Check your connection.</p>
          ) : shown?.length === 0 ? (
            <p className="text-body text-snow/70">No fans with an account match &quot;{q}&quot;.</p>
          ) : null}
        </div>
        {/* fiecare căutare nouă intră pe rând; după Add, rândul rămâne și doar butonul își schimbă starea */}
        {shown && shown.length > 0 && (
          <ul className="flex flex-col gap-2">
            {shown.map((r, i) => (
              <Row key={r.profile_id} card={r} rise={i} dep={results}>
                <RelationAction relation={r.relation} busy={busy === r.profile_id} onAct={() => act(r.profile_id, "POST")} />
              </Row>
            ))}
          </ul>
        )}
      </section>

      {actionError && (
        <p role="alert" className={`${ERROR} animate-shake`}>
          {actionError}
        </p>
      )}

      {failed ? (
        <>
          <p role="alert" className={ERROR}>
            Couldn&apos;t load your friends.
          </p>
          <button className={outlineButton} onClick={load}>
            Try again
          </button>
        </>
      ) : lists === null ? (
        <div className="h-32 rounded-card bg-snow/12" aria-label="Loading your friends" />
      ) : (
        // o cerere acceptată iese din Requests (popLayout: restul urcă în locul ei), iar prietenul apare în listă
        <div className="relative flex flex-col gap-6">
          <AnimatePresence mode="popLayout" initial={false}>
            {lists.incoming.length > 0 && (
              <Group key="requests" title="Requests" count={lists.incoming.length} dep={lists}>
                {lists.incoming.map((c, i) => (
                  <Row key={c.profile_id} card={c} rise={intro ? i : undefined} dep={lists} below>
                    <button className={GO} disabled={busy === c.profile_id} onClick={() => act(c.profile_id, "POST")}>
                      Accept
                    </button>
                    <button className={SOFT} disabled={busy === c.profile_id} onClick={() => act(c.profile_id, "DELETE")}>
                      Decline
                    </button>
                  </Row>
                ))}
              </Group>
            )}
            <Group
              key="friends"
              title="Your friends"
              count={lists.friends.length}
              dep={lists}
              empty={lists.friends.length === 0 && <p className="text-body text-snow/70">No friends yet. Search for a username or a name above.</p>}
            >
              {lists.friends.map((c, i) => (
                <Row key={c.profile_id} card={c} rise={intro ? lists.incoming.length + i : undefined} dep={lists}>
                  <button className={SOFT} disabled={busy === c.profile_id} onClick={() => remove(c)}>
                    Remove
                  </button>
                </Row>
              ))}
            </Group>
            {lists.outgoing.length > 0 && (
              <Group key="sent" title="Sent" count={lists.outgoing.length} dep={lists}>
                {lists.outgoing.map((c, i) => (
                  <Row key={c.profile_id} card={c} rise={intro ? lists.incoming.length + lists.friends.length + i : undefined} dep={lists}>
                    <button className={SOFT} disabled={busy === c.profile_id} onClick={() => act(c.profile_id, "DELETE")}>
                      Cancel
                    </button>
                  </Row>
                ))}
              </Group>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}

// Add → Requested, Accept → Friends: starea veche se stinge, cea nouă apare în locul ei (iconița și textul, cu blur)
function RelationAction({ relation, busy, onAct }: { relation: Relation; busy: boolean; onAct: () => void }) {
  const reduce = useReducedMotion();
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span
        key={relation}
        initial={{ opacity: 0, scale: 0.8, filter: "blur(4px)" }}
        animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
        exit={{ opacity: 0, scale: 0.8, filter: "blur(4px)", transition: reduce ? INSTANT : exit }}
        transition={reduce ? INSTANT : enter}
        className="flex"
      >
        {relation === "none" || relation === "pending_in" ? (
          <button className={GO} disabled={busy} onClick={onAct}>
            {relation === "none" ? <UserPlus size={16} aria-hidden /> : <Check size={16} aria-hidden />}
            {relation === "none" ? "Add" : "Accept"}
          </button>
        ) : (
          <span className="flex min-h-11 shrink-0 items-center gap-1.5 text-chip text-snow/70">
            {relation === "friends" ? <UserCheck size={16} aria-hidden /> : <Clock size={16} aria-hidden />}
            {relation === "friends" ? "Friends" : "Requested"}
          </span>
        )}
      </motion.span>
    </AnimatePresence>
  );
}

// o secțiune (Requests, Your friends, Sent): apare întreagă, iar numărul din titlu urcă la fiecare schimbare.
// fără exit: cu popLayout, o secțiune care s-ar stinge rămâne sub cea de dedesubt, care urcă peste ea; așa pleacă pe loc.
// dep: alunecă la locul nou doar când se schimbă listele, nu la fiecare tastă din căutarea de deasupra
function Group({
  ref,
  title,
  count,
  dep,
  empty,
  children,
}: {
  ref?: React.Ref<HTMLElement>;
  title: string;
  count: number;
  dep: unknown;
  empty?: React.ReactNode;
  children: React.ReactNode;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.section
      ref={ref}
      aria-label={title}
      layout="position"
      layoutDependency={dep}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={reduce ? INSTANT : enter}
      className="flex flex-col gap-2"
    >
      <h2 className="flex items-center gap-2 text-label text-snow/70 uppercase">
        {title}
        {/* aria-hidden: titlul rămâne doar numele, fără cifrele intermediare citite cu voce tare */}
        <span aria-hidden>
          <CountUp value={count} from={0} className="text-snow" />
        </span>
      </h2>
      {empty}
      <ul className="relative flex flex-col gap-2">
        <AnimatePresence mode="popLayout" initial={false}>
          {children}
        </AnimatePresence>
      </ul>
    </motion.section>
  );
}

// ListRow (vault/design/componente.md): avatar, numele, @username-ul și acțiunile în dreapta.
// below: acțiunile pe un rând al lor, ca Accept și Decline să încapă lângă un nume la 360 px.
// rise: intră pe rând (prima listă, o căutare nouă); fără el, rândul apare la locul lui (un prieten nou)
function Row({
  ref,
  card,
  rise,
  dep,
  below = false,
  children,
}: {
  ref?: React.Ref<HTMLLIElement>;
  card: Card;
  rise?: number;
  dep: unknown;
  below?: boolean;
  children: React.ReactNode;
}) {
  const reduce = useReducedMotion();
  // întârzierea se alege la montare: un rând nu reintră când lista se recitește
  const [stagger] = useState(() => (rise === undefined ? null : { animationDelay: `${Math.round(staggerDelay(rise) * 1000)}ms` }));
  return (
    <motion.li
      ref={ref}
      layout="position"
      layoutDependency={dep}
      initial={stagger ? false : { opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9, transition: reduce ? INSTANT : exit }}
      transition={reduce ? INSTANT : enter}
    >
      <div
        style={stagger ?? undefined}
        className={`flex gap-3 rounded-tile bg-ink ${below ? "flex-col p-3" : "min-h-14 items-center px-3 py-2"} ${stagger ? "animate-rise" : ""}`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <Avatar className="size-11">
            {/* link de 10 minute: dacă expiră, rămân inițialele */}
            {card.photo_url && <AvatarImage src={card.photo_url} alt="" />}
            <AvatarFallback className="bg-snow font-bold text-ink">{initials(card.full_name ?? card.handle)}</AvatarFallback>
          </Avatar>
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-body font-bold">{card.full_name ?? `@${card.handle}`}</span>
            {card.full_name && <span className="truncate text-body-sm text-snow/70">@{card.handle}</span>}
          </div>
        </div>
        <div className={below ? "grid grid-cols-2 gap-2" : "flex shrink-0 gap-2"}>{children}</div>
      </div>
    </motion.li>
  );
}
