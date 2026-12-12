// Ora evenimentului e în UTC în DB; pe ecran o arătăm pe ora României
const dateFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "Europe/Bucharest",
});

export const formatEventDate = (startsAt: string) => dateFormat.format(new Date(startsAt));

// blocul de dată din Discover: ziua mare, luna dedesubt
const dayFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", timeZone: "Europe/Bucharest" });
const monthFormat = new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "Europe/Bucharest" });
export const dayAndMonth = (startsAt: string) => ({
  day: dayFormat.format(new Date(startsAt)),
  month: monthFormat.format(new Date(startsAt)),
});

// events.kind: festival, club sau concert (contracte.md, „Feed de evenimente”)
const KIND_LABELS: Record<string, string> = { festival: "Festival", club: "Club night", concert: "Concert" };
export const kindLabel = (kind: string) => KIND_LABELS[kind] ?? kind;
