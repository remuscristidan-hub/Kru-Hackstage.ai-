import { DEMO_EVENT_ID } from "@/lib/db/demo";

// Zonele festivalului, comune pentru Live și harta 3D. x, y = poziția în cadrul de dronă (%),
// proiectată din scena Blender (camera CAM_Drone), nu ghicită după imagine.
// mock: mvp-si-demo.md, Live merge pe date mock, fără GPS real
export const ZONES = [
  { name: "Main stage", x: 28.8, y: 40.9 },
  { name: "Center stage", x: 45.9, y: 72.9 },
  { name: "Food court", x: 42.9, y: 55.1 },
  { name: "Hype dome", x: 18.3, y: 62.3 },
  { name: "Lunapark", x: 86.6, y: 62.7 },
  // proiecția dă 93,5%: mutat la 90%, ca butonul cu avatare să nu iasă din cadru
  { name: "Entrance", x: 90, y: 48.7 },
];
export const zoneOf = (id: string) => [...id].reduce((sum, c) => sum + c.charCodeAt(0), 0) % ZONES.length;
// zona aleasă rămâne la schimbarea tab-ului (doar în sesiunea browserului), aceeași pe Live și pe harta 3D
export const ZONE_KEY = "kru.zone";

// Harta 3D e doar a lui Driftline: numele „Nibiru” apare doar dacă îl confirmă organizatorul
export const FESTIVAL_MAP_EVENT_ID = DEMO_EVENT_ID;
