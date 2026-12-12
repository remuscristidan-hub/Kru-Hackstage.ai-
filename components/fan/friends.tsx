"use client";

import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { outlineButton } from "@/components/fan/fan-button";
import { initials } from "@/components/fan/initials";
import { useMyId } from "@/hooks/use-join-squad";
import { createClient } from "@/lib/supabase/client";

// Prietenii, în afara squad-urilor (contracte.md, Ghid §12), doar cu cont. Lista o dă serverul; relația o schimbă
// tot el: POST /api/friends trimite sau acceptă, DELETE /api/friends/[id] refuză, retrage sau scoate.
type Card = { profile_id: string; handle: string; full_name: string | null; photo_url: string | null };
type Relation = "none" | "friends" | "pending_out" | "pending_in";
type Lists = { friends: Card[]; incoming: Card[]; outgoing: Card[] };

const ERROR = "text-body font-semibold text-pink";
const GO = "flex min-h-11 shrink-0 items-center rounded-full bg-lime px-4 text-chip font-semibold text-ink";
const SOFT = "flex min-h-11 shrink-0 items-center rounded-full border border-pink px-4 text-chip";

export function Friends() {
  const router = useRouter();
  const me = useMyId();
  // răspunsurile întârziate nu suprascriu unul mai nou (o cerere acceptată nu reapare ca nouă)
  const latest = useRef(0);
  const [lists, setLists] = useState<Lists | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{ q: string; list: (Card & { relation: Relation })[] } | null>(null);
  const [searchFailed, setSearchFailed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [searchTick, setSearchTick] = useState(0);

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
        <Input
          id="friend-search"
          type="search"
          value={query}
          onChange={(e) => (setQuery(e.target.value), setSearchFailed(false))}
          placeholder="Username or name"
          maxLength={24}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className="h-12 rounded-input border-snow bg-snow px-4 text-base text-ink"
        />
        <div aria-live="polite">
          {searchFailed ? (
            <p className={ERROR}>Couldn&apos;t search. Check your connection.</p>
          ) : shown?.length === 0 ? (
            <p className="text-body text-snow/70">No fans with an account match &quot;{q}&quot;.</p>
          ) : null}
        </div>
        {shown && shown.length > 0 && (
          <ul className="flex flex-col gap-2">
            {shown.map((r) => (
              <Row key={r.profile_id} card={r}>
                {r.relation === "none" ? (
                  <button className={GO} disabled={busy === r.profile_id} onClick={() => act(r.profile_id, "POST")}>
                    Add
                  </button>
                ) : r.relation === "pending_in" ? (
                  <button className={GO} disabled={busy === r.profile_id} onClick={() => act(r.profile_id, "POST")}>
                    Accept
                  </button>
                ) : (
                  <span className="shrink-0 text-chip text-snow/70">{r.relation === "friends" ? "Friends" : "Requested"}</span>
                )}
              </Row>
            ))}
          </ul>
        )}
      </section>

      {actionError && (
        <p role="alert" className={ERROR}>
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
        <>
          {lists.incoming.length > 0 && (
            <Group title="Requests">
              {lists.incoming.map((c) => (
                <Row key={c.profile_id} card={c}>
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
          <Group title="Your friends">
            {lists.friends.length === 0 ? (
              <p className="text-body text-snow/70">No friends yet. Search for a username or a name above.</p>
            ) : (
              lists.friends.map((c) => (
                <Row key={c.profile_id} card={c}>
                  <button className={SOFT} disabled={busy === c.profile_id} onClick={() => remove(c)}>
                    Remove
                  </button>
                </Row>
              ))
            )}
          </Group>
          {lists.outgoing.length > 0 && (
            <Group title="Sent">
              {lists.outgoing.map((c) => (
                <Row key={c.profile_id} card={c}>
                  <button className={SOFT} disabled={busy === c.profile_id} onClick={() => act(c.profile_id, "DELETE")}>
                    Cancel
                  </button>
                </Row>
              ))}
            </Group>
          )}
        </>
      )}
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <h2 className="text-label text-snow/70 uppercase">{title}</h2>
      <ul className="flex flex-col gap-2">{children}</ul>
    </section>
  );
}

// ListRow (vault/design/componente.md): avatar, numele, @username-ul și acțiunile în dreapta
function Row({ card, children }: { card: Card; children: React.ReactNode }) {
  return (
    <li className="flex min-h-14 items-center gap-3 rounded-tile bg-ink px-3 py-2">
      <Avatar className="size-11">
        {/* link de 10 minute: dacă expiră, rămân inițialele */}
        {card.photo_url && <AvatarImage src={card.photo_url} alt="" />}
        <AvatarFallback className="bg-snow font-bold text-ink">{initials(card.full_name ?? card.handle)}</AvatarFallback>
      </Avatar>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-body font-bold">{card.full_name ?? `@${card.handle}`}</span>
        {card.full_name && <span className="truncate text-body-sm text-snow/70">@{card.handle}</span>}
      </div>
      <div className="flex shrink-0 gap-2">{children}</div>
    </li>
  );
}
