// o seară din Discover, așa cum o scoate discover/page.tsx din events, squads și event_artists
export type FeedEvent = {
  id: string;
  name: string;
  venue: string;
  city: string;
  kind: string;
  // cele 4 cu afiș: țigla mare din grilă și pin mai mare pe hartă
  featured: boolean;
  // punctul de pe harta României (contracte.md, „Feed de evenimente”); null = nu apare pe hartă
  lat: number | null;
  lng: number | null;
  date: string;
  day: string;
  month: string;
  // starts_at, ISO în UTC: ordinea serilor și luna din filtrul hărții
  startsAt: string;
  // încă n-a trecut (ends_at, după ora serverului): doar serile astea apar pe hartă
  upcoming: boolean;
  squads: number;
  // pentru căutarea din Discover
  squadNames: string[];
  spotsLeft: number;
  // handle: pagina artistului, /a/[handle]
  lineup: { id: string; name: string; handle: string; headliner: boolean }[];
  // afișul din public/brand/events și creditul lui; vin mereu împreună (contracte.md, events). Creditul nu se mai
  // afișează: din el se vede doar dacă imaginea e generată AI (chip-ul „AI”, Art. 9.2)
  cover: { path: string; credit: string } | null;
  // descrierea scurtă a serii (events.blurb): sub afiș și pe pagina serii, în locul creditului
  blurb: string | null;
  // pusă de un artist cu cont (events.created_by): sticker-ul „New” pe țiglă
  isNew: boolean;
};
