"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { primaryButton } from "@/components/fan/fan-button";

// Apare doar după un 401 de la butoanele dashboard-ului (contracte.md, „Ce e nou”, 21:15).
// Câmp de parolă: dashboard-ul e pe proiector, PIN-ul nu se vede
export function ArtistPin({ onSave }: { onSave: (pin: string) => void }) {
  const [pin, setPin] = useState("");

  return (
    <form
      className="flex w-full animate-rise flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (pin.trim()) onSave(pin.trim());
      }}
    >
      <label htmlFor="artist-pin" className="text-label uppercase">
        Artist PIN
      </label>
      <Input
        id="artist-pin"
        type="password"
        autoComplete="off"
        value={pin}
        onChange={(e) => setPin(e.target.value)}
        className="h-12 rounded-input border-snow bg-snow px-4 text-base text-ink"
        autoFocus
      />
      <button type="submit" className={primaryButton} disabled={!pin.trim()}>
        Save PIN
      </button>
    </form>
  );
}
