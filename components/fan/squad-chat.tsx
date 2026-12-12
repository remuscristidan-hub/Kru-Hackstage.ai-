"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowUp } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useFanProfile } from "@/hooks/use-join-squad";
import { createClient } from "@/lib/supabase/client";

type Message = { id: string; body: string; profile_id: string; created_at: string };

const MAX_BODY = 500;

// mock: înlocuiește cu ChatBubble / Composer din components/brand (Design+Pitch)
export function SquadChat({ squadId, handles }: { squadId: string; handles: Record<string, string> }) {
  const profile = useFanProfile();
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const isMember = profile?.squadId === squadId;

  // adaugă fără dubluri: mesajul tău vine o dată din insert și încă o dată din realtime
  const add = (msg: Message) =>
    setMessages((current) => (current?.some((m) => m.id === msg.id) ? current : [...(current ?? []), msg]));

  useEffect(() => {
    const supabase = createClient();
    supabase
      .from("messages")
      .select("id, body, profile_id, created_at")
      .eq("squad_id", squadId)
      .order("created_at", { ascending: false })
      .limit(50)
      .then(({ data, error }) => {
        if (error) setError("Couldn't load the chat. Try again.");
        else setMessages(data.toReversed());
      });

    const channel = supabase
      .channel(`messages:${squadId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `squad_id=eq.${squadId}` },
        ({ new: msg }) => add(msg as Message),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [squadId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = String(new FormData(form).get("body") ?? "").trim();
    if (!body || !profile || sending) return;
    if (body.length > MAX_BODY) {
      setError(`Keep it under ${MAX_BODY} characters.`);
      return;
    }
    setSending(true);
    setError(null);
    const { data, error } = await createClient()
      .from("messages")
      .insert({ squad_id: squadId, profile_id: profile.profileId, body })
      .select("id, body, profile_id, created_at")
      .single();
    setSending(false);
    if (error) {
      setError("Message not sent. Try again.");
      return;
    }
    form.reset();
    add(data);
  }

  return (
    <section aria-label="Squad chat" className="flex flex-col gap-3">
      <h2 className="text-label text-snow/70 uppercase">Chat</h2>

      {messages === null && !error ? (
        <div className="h-24 rounded-tile bg-snow/12" />
      ) : messages?.length === 0 ? (
        <p className="text-body text-snow/70">No messages yet. Say hi to your squad.</p>
      ) : (
        <ol className="flex flex-col gap-2" aria-live="polite">
          {messages?.map((m) => {
            const mine = m.profile_id === profile?.profileId;
            return (
              <li
                key={m.id}
                className={`flex max-w-4/5 flex-col gap-1 rounded-tile px-4 py-3 ${mine ? "self-end bg-lime text-ink" : "self-start bg-snow/12"}`}
              >
                {!mine && <span className="text-chip font-bold">{handles[m.profile_id] ?? "Someone"}</span>}
                <span className="text-body break-words">{m.body}</span>
              </li>
            );
          })}
        </ol>
      )}
      <div ref={endRef} />

      {error && (
        <p role="alert" className="text-body font-semibold text-pink">
          {error}
        </p>
      )}

      {isMember ? (
        <form onSubmit={onSubmit} className="sticky bottom-24 flex gap-2 bg-black py-2">
          <Input
            name="body"
            aria-label="Message"
            placeholder="Message your squad"
            maxLength={MAX_BODY}
            autoComplete="off"
            className="h-12 flex-1 rounded-full border-ink bg-snow px-4 text-base text-ink focus-visible:border-ink focus-visible:ring-ink"
          />
          <button
            type="submit"
            aria-label="Send message"
            disabled={sending}
            className="flex size-12 shrink-0 items-center justify-center rounded-full bg-lime text-ink disabled:opacity-50"
          >
            <ArrowUp size={20} aria-hidden />
          </button>
        </form>
      ) : (
        profile !== undefined && (
          <Link href={`/join/${squadId}`} className="text-body font-semibold text-lime underline">
            Join this squad to chat
          </Link>
        )
      )}
    </section>
  );
}
