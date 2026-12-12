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
  squads: number;
  // pentru căutarea din Discover
  squadNames: string[];
  spotsLeft: number;
  lineup: { id: string; name: string; headliner: boolean }[];
  // afișul din public/brand/events și creditul lui; vin mereu împreună (contracte.md, events)
  cover: { path: string; credit: string } | null;
};
