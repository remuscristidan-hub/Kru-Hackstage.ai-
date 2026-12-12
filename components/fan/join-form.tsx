"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useJoinSquad, type JoinTarget } from "@/hooks/use-join-squad";

export function JoinForm({ target }: { target: JoinTarget }) {
  const router = useRouter();
  const { join, pending, error } = useJoinSquad(target);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nickname = new FormData(event.currentTarget).get("nickname");
    const profile = await join(typeof nickname === "string" ? nickname : "");
    if (profile) router.push("/drop");
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3" noValidate>
      <label htmlFor="nickname" className="text-label uppercase">
        Your nickname
      </label>
      <Input
        className="h-12 rounded-input border-ink bg-snow px-4 text-base text-ink focus-visible:border-ink focus-visible:ring-ink"
        id="nickname"
        name="nickname"
        autoComplete="nickname"
        maxLength={20}
        required
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? "nickname-error" : undefined}
      />
      {error && (
        <p id="nickname-error" role="alert" className="text-body font-semibold">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" className="h-14 w-full rounded-full px-6 text-button font-bold" disabled={pending}>
        {pending ? "Joining…" : "Join squad"}
      </Button>
    </form>
  );
}
