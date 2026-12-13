"use client";

import { ACCOUNT_KEY, clearProfile, readProfile, saveProfile, type FanProfile } from "@/hooks/use-join-squad";
import { createClient } from "@/lib/supabase/client";

// Contul de după DROP (contracte.md, pasul 9 și Ghid §6). Rutele răspund cu { error, reason } la erori;
// status 0 = eroare de rețea
type Result<T> = { ok: true; status: number; data: T } | { ok: false; status: number; reason?: string };

async function call<T>(url: string, init?: RequestInit): Promise<Result<T>> {
  try {
    const res = await fetch(url, init);
    const body = await res.json().catch(() => ({}));
    return res.ok ? { ok: true, status: res.status, data: body as T } : { ok: false, status: res.status, reason: body.reason };
  } catch {
    return { ok: false, status: 0 };
  }
}

const send = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

// poza pe care tocmai a urcat-o fanul, pentru Me (contracte.md, Ghid §6, „Are cont?”)
// shortcut: ține doar până la reîncărcarea paginii; după, Me arată inițiale până citim photo_url din GET /api/me
export const myPhoto = { url: null as string | null };

export function setMyPhoto(url: string | null) {
  if (myPhoto.url && myPhoto.url !== url) URL.revokeObjectURL(myPhoto.url);
  myPhoto.url = url;
}

// data nașterii pleacă doar aici: nu o salvăm nicăieri (nici localStorage, nici loguri)
export function requestPhotoUpload(birthDate: string, parentalConsent: boolean) {
  return call<{ path: string; token: string }>(
    "/api/me/photo",
    send("POST", { birth_date: birthDate, parental_consent: parentalConsent, accept_terms: true, photo_consent: true }),
  );
}

// numele real pleacă abia după acord și vârstă (POST /api/me/photo → 201): unui fan refuzat nu-i salvăm nimic
export function saveFullName(fullName: string) {
  return call<{ full_name: string }>("/api/me", send("PATCH", { full_name: fullName }));
}

export async function uploadPhoto(path: string, token: string, blob: Blob) {
  const { error } = await createClient().storage.from("avatars").uploadToSignedUrl(path, token, blob, { contentType: "image/jpeg" });
  if (error) throw error;
}

async function signIn(email: string, password: string) {
  const { data, error } = await createClient().auth.signInWithPassword({ email, password });
  return error ? null : data.user;
}

function markAccount() {
  localStorage.setItem(ACCOUNT_KEY, "1");
  const profile = readProfile();
  if (profile) saveProfile({ ...profile, hasAccount: true });
}

// "ok", "signin_failed" (contul există, dar telefonul a rămas fără sesiune) sau reason-ul rutei
export async function createAccount(email: string, password: string): Promise<string> {
  // id-ul sesiunii anonime: fanul intrat direct (fără QR) n-are încă kru.profile
  const anonId = (await createClient().auth.getSession()).data.session?.user.id;
  if (!anonId) return "no_profile";
  const convert = () => call("/api/me/account", send("POST", { email, password }));
  let result = await convert();
  // la 500, rețea sau 401 după trimitere, poate contul s-a făcut și serverul a închis sesiunea înainte de răspuns
  if (!result.ok && (result.status === 0 || result.status === 401 || result.status === 500)) {
    const user = await signIn(email, password);
    if (!user) return result.reason ?? "failed";
    // emailul și parola sunt ale altui cont: nu-l lipim de profilul anonim de pe telefon
    if (user.id !== anonId) {
      await createClient().auth.signOut({ scope: "local" });
      return "email_taken";
    }
    result = await convert();
    if (result.ok) markAccount();
    return result.ok ? "ok" : (result.reason ?? "failed");
  }
  if (!result.ok) return result.reason ?? "failed";
  // serverul a închis toate sesiunile fanului când a pus parola: fără sign-in, telefonul rămâne fără sesiune
  if (!(await signIn(email, password))) return "signin_failed";
  markAccount();
  return "ok";
}

// Contul demo pentru jurizare (contracte.md §18). true = fanul e logat cu contul demo (sau avea deja cont);
// false = rămâne contul obișnuit. Parola vine doar în răspuns și pleacă doar în sign-in: nu o salvăm nicăieri.
async function makeDemoAccount(): Promise<boolean> {
  const result = await call<{ email: string; password: string }>("/api/demo/fan", { method: "POST" });
  // 404 demo_off, 429 demo_full, 500 sau rețea: contul obișnuit
  if (!result.ok) return false;
  // 200 { already: true }: sesiunea e deja un cont
  if (result.status === 200) return true;
  const user = await signIn(result.data.email, result.data.password);
  if (!user) return false;
  // contul demo e nou și fără squad: profilul local (alt fan, telefon împrumutat) nu mai e al lui
  if (readProfile()?.profileId !== user.id) {
    clearProfile();
    localStorage.removeItem("kru.lastDrop");
  }
  setMyPhoto(null);
  markAccount();
  return true;
}

// cererea în curs e comună: două gărzi deschise deodată (sau un ecran nou) nu fac două conturi.
// Un refuz rămâne ținut minte până la sign-out, ca fiecare ecran să nu mai ceară; un „true” nu: dacă sesiunea
// dispare fără SIGNED_OUT (cookie-uri șterse), gardul nu deschide ecranul fără ea
let pending: Promise<boolean> | null = null;
let refused = false;

export function demoAccount(): Promise<boolean> {
  if (refused) return Promise.resolve(false);
  pending ??= makeDemoAccount()
    .catch(() => false)
    .then((ok) => {
      pending = null;
      refused = !ok;
      return ok;
    });
  return pending;
}

// după „Delete my data” sau sign-out: următorul ecran fără cont poate primi alt cont demo.
// O cerere încă în curs rămâne: altfel un sign-out venit în timpul ei ar face al doilea cont
export function forgetDemoAccount() {
  refused = false;
}

type Me = {
  handle: string;
  squads: { squad_id: string; event_id: string; squad_name: string; artist_name: string | null }[];
  solo_events?: { event_id: string; event_name: string }[];
};

// Pe alt telefon: sign-in, apoi profilul local refăcut din GET /api/me: squads[0] sau, solo, solo_events[0].
// "failed" = email sau parolă greșite; null = contul nu e în niciun squad (sau ruta nu răspunde): fanul alege unul
export async function signInAndRestore(email: string, password: string): Promise<FanProfile | null | "failed"> {
  const user = await signIn(email, password);
  if (!user) return "failed";
  markAccount();
  setMyPhoto(null);
  const me = await call<Me>("/api/me", { cache: "no-store" });
  const squad = me.ok ? me.data.squads?.[0] : undefined;
  const solo = me.ok ? me.data.solo_events?.[0] : undefined;
  if (me.ok && (squad || solo)) {
    const profile: FanProfile = {
      squadId: squad?.squad_id ?? null,
      eventId: squad?.event_id ?? solo!.event_id,
      squadName: squad?.squad_name ?? null,
      artistName: squad?.artist_name ?? null,
      profileId: user.id,
      nickname: me.data.handle,
      hasAccount: true,
    };
    saveProfile(profile);
    return profile;
  }
  const local = readProfile();
  // profilul local e al altui fan (telefon împrumutat, alt cont): /drop nu trebuie să mai lucreze cu el
  if (local?.profileId !== user.id) {
    localStorage.removeItem("kru.profile");
    localStorage.removeItem("kru.lastDrop");
    return null;
  }
  saveProfile({ ...local, hasAccount: true });
  return local;
}

// Me → ștergerea: merge și pentru fanii anonimi. Montajele publice rămân (contracte.md, API, DELETE /api/me)
export async function deleteMyData() {
  const result = await call("/api/me", send("DELETE", { confirm: true }));
  if (!result.ok) return false;
  clearProfile();
  localStorage.removeItem("kru.lastDrop");
  localStorage.removeItem(ACCOUNT_KEY);
  setMyPhoto(null);
  await createClient().auth.signOut({ scope: "local" });
  return true;
}
