"use client";

import { useEffect, useState } from "react";

// @username-ul (contracte.md, Ghid §13): îl verifică serverul, cu GET /api/handles
export type HandleReason = "handle_invalid" | "handle_reserved" | "handle_taken";
export type HandleCheck = { handle: string; available: boolean; reason: HandleReason | null; suggestions: string[] };

export const HANDLE_MESSAGES: Record<HandleReason, string> = {
  handle_invalid: "Use 3 to 24 lowercase letters, digits, dots or underscores. Start and end with a letter or digit.",
  handle_reserved: "This username is reserved. Pick another one.",
  handle_taken: "This username is taken.",
};

// cum îl salvează serverul
export const normalizeHandle = (raw: string) => raw.trim().toLowerCase();

export async function checkHandle(handle: string, signal?: AbortSignal): Promise<HandleCheck> {
  const res = await fetch(`/api/handles?u=${encodeURIComponent(handle)}`, { signal });
  if (!res.ok) throw new Error(`GET /api/handles ${res.status}`);
  return res.json();
}

// „Ana Popescu” → până la 3 username-uri libere
export async function suggestHandles(name: string, signal?: AbortSignal): Promise<string[]> {
  const res = await fetch(`/api/handles?name=${encodeURIComponent(name)}`, { signal });
  if (!res.ok) throw new Error(`GET /api/handles ${res.status}`);
  return (await res.json()).suggestions;
}

// verificarea pornește la 300 ms după ultima tastă. check e null cât nu știm nimic despre valoarea de acum
export function useHandleCheck(raw: string) {
  const handle = normalizeHandle(raw);
  const [check, setCheck] = useState<HandleCheck | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    // sub 3 caractere e sigur prea scurt: fără mesaj de eroare cât fanul încă scrie
    if (handle.length < 3) return;
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      checkHandle(handle, ctrl.signal)
        .then((result) => (setCheck(result), setFailed(null)))
        .catch(() => !ctrl.signal.aborted && setFailed(handle));
    }, 300);
    return () => (clearTimeout(timer), ctrl.abort());
  }, [handle]);

  return { check: check?.handle === handle ? check : null, failed: failed === handle };
}
