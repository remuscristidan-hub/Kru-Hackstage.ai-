"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useJoinSquad } from "@/hooks/use-join-squad";

export function JoinForm({ squadId }: { squadId: string }) {
  const router = useRouter();
  const { join, pending, error } = useJoinSquad(squadId);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nickname = new FormData(event.currentTarget).get("nickname");
    const profile = await join(typeof nickname === "string" ? nickname : "");
    if (profile) router.push("/drop");
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3" noValidate>
      <label htmlFor="nickname" className="text-label uppercase text-ink/70">
        Your nickname
      </label>
      <Input
        id="nickname"
        name="nickname"
        autoComplete="nickname"
        maxLength={20}
        required
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? "nickname-error" : undefined}
      />
      {error && (
        <p id="nickname-error" role="alert" className="text-body font-semibold text-red">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Joining…" : "Join squad"}
      </Button>
    </form>
  );
}
