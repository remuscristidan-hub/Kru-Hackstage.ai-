"use client";

import Link from "next/link";
import { useEffect, useRef, useState, ViewTransition } from "react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { LayoutGrid, Map as MapIcon, Play, Search, Sparkle, Sparkles, Users, X } from "lucide-react";
import type { FeedEvent } from "@/components/fan/event-card";
import { outlineButton } from "@/components/fan/fan-button";
import { enter, eventMorphName, exit, NAV_SLIDE } from "@/components/fan/motion";
import { MapBand, RomaniaMap } from "@/components/fan/romania-map";
import { AI_CREDIT, AiChip } from "@/components/fan/ai-chip";

// montajul public al ultimului DROP gata (drop_edits.video_path), sau null dacă nu e niciunul
export type LastDrop = { eventName: string; url: string } | null;

const KINDS = ["festival", "club", "concert"];
// „bucuresti” găsește „București”: fără diacritice și fără litere mari
const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
// intrarea pe ecran merge de sus în jos: header, bandă, căutare, filtre, apoi țiglele (stagger 50 ms)
const delay = (ms: number) => ({ animationDelay: `${ms}ms` });
// intrarea rulează doar la prima vizită: la „înapoi” din pagina serii țiglele trebuie să fie deja pe loc,
// altfel morph-ul aterizează pe o țiglă încă invizibilă (se pune doar în effect, deci serverul o vede mereu false)
let introPlayed = false;

// Discover ca grila de Explore (Figma, „Discover · feed”, C): banda cu artiști, căutare, filtre, mozaic 4:5
// cu prima seară mare, montajul ultimului DROP și harta României ca țiglă
export function Explore({ events, lastDrop, map }: { events: FeedEvent[]; lastDrop: LastDrop; map: boolean }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<string | null>(null);
  const [intro] = useState(() => !introPlayed);
  // după primul filtru sau prima căutare, țiglele care revin intră fără întârzierea de la început
  const [touched, setTouched] = useState(false);
  const rise = intro ? "animate-rise" : "";
  const reduce = useReducedMotion();
  useEffect(() => {
    introPlayed = true;
  }, []);
  const input = useRef<HTMLInputElement>(null);
  const cities = [...new Set(events.map((e) => e.city))].sort((a, b) => a.localeCompare(b, "ro"));
  // line-up-urile vin deja în ordinea de pe afiș (page.tsx), deci headlinerii primii
  // un artist o singură dată (după handle), cu linkul spre pagina lui
  const artists = [...new Map(events.flatMap((e) => e.lineup.map((a) => [a.handle, { name: a.name, handle: a.handle }] as const))).values()];
  const q = fold(query.trim());
  const shown = events.filter(
    (e) =>
      (!filter || e.kind === filter || e.city === filter) &&
      (!q || fold([e.name, e.venue, e.city, ...e.lineup.map((a) => a.name), ...e.squadNames].join(" ")).includes(q)),
  );
  const view = events.length === 0 ? "empty" : shown.length === 0 ? "none" : map ? "map" : "grid";

  return (
    // Discover ↔ pagina serii: restul ecranului alunecă (kru-mock.css, .nav-forward / .nav-back)
    <ViewTransition enter={NAV_SLIDE} exit={NAV_SLIDE} default="none">
      <div className="flex flex-col gap-4">
        <h1 className="sr-only">Discover</h1>
        <header className={`flex ${rise} items-center justify-between gap-2`}>
          {/* logo-ul kru (varianta 31, public/brand/logo/README.md): semnul cu numele, pe fundalul negru al aplicației */}
          {/* eslint-disable-next-line @next/next/no-img-element -- SVG din public/, fără nimic de optimizat */}
          <img src="/brand/logo/svg/lockup/kru-horizontal-dark.svg" alt="kru" className="h-12 w-auto" />
          <div className="flex gap-2">
            <Link
              href={map ? "/discover" : "/discover?view=map"}
              aria-label={map ? "Back to the grid" : "Map"}
              className={`flex size-11 items-center justify-center rounded-full transition duration-250 active:scale-90 ${map ? "bg-lime text-ink" : "border border-snow/20"}`}
            >
              {map ? <LayoutGrid size={20} aria-hidden /> : <MapIcon size={20} aria-hidden />}
            </Link>
            <Link
              href="/match"
              aria-label="Taste match: pick your artists"
              className="flex size-11 items-center justify-center rounded-full border border-snow/20 transition-transform duration-150 active:scale-90"
            >
              <Sparkles size={20} aria-hidden />
            </Link>
          </div>
        </header>

        {artists.length > 0 && <Marquee artists={artists} rise={rise} />}

        <label
          style={delay(100)}
          className={`flex h-11 ${rise} items-center gap-2 rounded-input bg-ink pl-4 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-pink`}
        >
          <Search size={20} aria-hidden className="shrink-0 text-snow/70" />
          <input
            ref={input}
            type="search"
            value={query}
            onChange={(e) => (setQuery(e.target.value), setTouched(true))}
            placeholder="Events, artists, squads"
            aria-label="Search events, artists and squads"
            // butonul nativ de ștergere apare doar pe Chrome; îl înlocuiește al nostru, care merge și pe iPhone
            className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-snow/70 [&::-webkit-search-cancel-button]:hidden"
          />
          <AnimatePresence initial={false}>
            {query && (
              <motion.button
                key="clear"
                type="button"
                aria-label="Clear search"
                onClick={() => (setQuery(""), input.current?.focus())}
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.6, transition: exit }}
                transition={enter}
                className="flex size-11 shrink-0 items-center justify-center"
              >
                <X size={18} aria-hidden />
              </motion.button>
            )}
          </AnimatePresence>
        </label>

        {/* layoutScroll: pastila de mai jos ține cont de derularea rândului */}
        <motion.div layoutScroll role="group" aria-label="Filter" style={delay(150)} className={`-mx-6 flex ${rise} gap-2 overflow-x-auto px-6`}>
          {[null, ...KINDS, ...cities].map((f) => {
            const on = f === filter;
            return (
              <button
                key={f ?? "all"}
                aria-pressed={on}
                onClick={(ev) => {
                  setFilter(f);
                  setTouched(true);
                  // chip-ul ales nu rămâne pe jumătate în afara ecranului
                  ev.currentTarget.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest", inline: "center" });
                }}
                className={`relative flex min-h-11 shrink-0 items-center rounded-full border px-4 text-chip transition-colors duration-250 ${on ? "border-transparent text-ink" : "border-snow/20"}`}
              >
                {/* pastila lime alunecă de la filtrul vechi la cel nou */}
                {on && <motion.span layoutId="filter-pill" aria-hidden className="absolute inset-0 rounded-full bg-lime" transition={enter} />}
                <span className="relative">{f === null ? "All" : KINDS.includes(f) ? f[0].toUpperCase() + f.slice(1) : f}</span>
              </button>
            );
          })}
        </motion.div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={view}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8, transition: exit }}
            transition={enter}
            className="flex flex-col gap-4"
          >
            {view === "empty" ? (
              <p className="font-display text-title-sm">Nothing on the calendar yet.</p>
            ) : view === "none" ? (
              <div className="flex flex-col items-start gap-4">
                <p className="font-display text-title-sm">No nights match.</p>
                <button onClick={() => (setQuery(""), setFilter(null))} className={outlineButton}>
                  Show all nights
                </button>
              </div>
            ) : view === "map" ? (
              <RomaniaMap events={shown} />
            ) : (
              // cu un filtru, doar serile găsite: montajul și harta mică rămân pe grila întreagă
              <Grid events={shown} lastDrop={filter || q ? null : lastDrop} withMap={!filter && !q} stagger={intro && !touched} />
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </ViewTransition>
  );
}

// banda „de festival” cu artiștii din feed: doar decor (artiștii se caută din câmpul de mai jos)
// fiecare nume duce la pagina artistului (/a/[handle]). Banda e decor pentru cititorul de ecran (aria-hidden),
// deci linkurile nu intră nici în ordinea tab-ului: aceiași artiști au linkuri în line-up-ul de pe pagina serii
function Marquee({ artists, rise }: { artists: { name: string; handle: string }[]; rise: string }) {
  return (
    <div aria-hidden style={delay(50)} className={`-mx-6 ${rise} overflow-hidden py-2`}>
      {/* mai lată decât ecranul cu 16 px pe fiecare parte, ca rotită să nu-i se vadă capetele */}
      <div className="-mx-4 -rotate-2 bg-lime py-2 text-ink">
        <div className="flex w-max animate-marquee font-display text-title-sm uppercase">
          {[0, 1].map((copy) => (
            <span key={copy} className="flex">
              {artists.map((a) => (
                <Link key={a.handle} href={`/a/${a.handle}`} tabIndex={-1} className="flex items-center gap-4 pr-4">
                  {a.name}
                  <Sparkle size={18} className="fill-current" />
                </Link>
              ))}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

type Cell = { key: string; span?: string; node: React.ReactNode };

function Grid({ events, lastDrop, withMap, stagger }: { events: FeedEvent[]; lastDrop: LastDrop; withMap: boolean; stagger: boolean }) {
  // featured vin primele (page.tsx), deci prima seară e și cea mai importantă: doar ea e țigla mare
  const [first, ...rest] = events;
  const cells: Cell[] = [
    { key: first.id, span: "col-span-2 row-span-2", node: <EventTile event={first} big /> },
    ...rest.map((e) => ({ key: e.id, node: <EventTile event={e} /> })),
  ];
  // montajul în mijlocul rândului de sub țigla mare
  if (lastDrop) cells.splice(4, 0, { key: "drop", node: <DropTile drop={lastDrop} /> });
  // harta: o bandă pe toată lățimea, imediat sub prima seară, nu o țiglă printre celelalte
  if (withMap) cells.splice(3, 0, { key: "map", span: "col-span-3", node: <MapBand events={events} /> });

  return (
    <ul role="list" aria-label="Nights" className="relative -mx-6 grid grid-flow-dense grid-cols-3 gap-1">
      {/* la prima vizită țiglele intră una după alta (CSS, merge și înainte de JS); la filtrare cele rămase se mută
          la locul nou (layout), cele care pleacă se micșorează, iar cele care revin apar pe loc (initial, fără întârziere) */}
      <AnimatePresence mode="popLayout" initial={false}>
        {cells.map((c, i) => (
          <motion.li
            key={c.key}
            layout="position"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9, transition: exit }}
            transition={enter}
            className={c.span}
          >
            <div style={stagger ? delay(200 + Math.min(i, 8) * 50) : undefined} className={stagger ? "animate-rise" : undefined}>
              {c.node}
            </div>
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}

// la tap, țigla se transformă în fața serii din header-ul paginii ei (morph, kru-mock.css)
function EventTile({ event: e, big = false }: { event: FeedEvent; big?: boolean }) {
  return (
    <ViewTransition name={eventMorphName(e.id)} share="morph" default="none">
      {/* prefetch întreg: fără el pagina serii trece întâi prin loading și morph-ul nu mai are cu ce se lega */}
      <Link
        href={`/discover/${e.id}`}
        prefetch
        transitionTypes={["nav-forward"]}
        className="relative block transition-transform duration-150 active:scale-97"
      >
        {e.cover ? <PosterTile event={e} cover={e.cover} /> : big && e.featured ? <HeroTile event={e} /> : <DateTile event={e} big={big} />}
        {/* pe țigla fără afiș stă lângă lună, nu peste zi: la 360 px ziua și stickerul nu încap pe același rând */}
        {e.squads > 0 && !(big && e.featured && !e.cover) && <SquadSticker count={e.squads} top={e.cover ? "top-3" : "top-12"} />}
        {/* seara pusă de artist: sub sticker-ul de squad-uri, dacă are și squad-uri */}
        {e.isNew && <NewSticker top={e.squads > 0 ? "top-22" : e.cover ? "top-3" : "top-12"} />}
      </Link>
    </ViewTransition>
  );
}

// mock: înlocuiește cu components/brand/Sticker (Design+Pitch): colțul cardului, lime, ușor rotit
function SquadSticker({ count, top }: { count: number; top: string }) {
  return (
    <span className={`absolute ${top} right-2 flex -rotate-6 items-center gap-1 rounded-sticker bg-lime px-3 py-1.5 text-chip font-bold text-ink tabular-nums`}>
      <Users size={14} aria-hidden />
      {count}
      <span className="sr-only">{count === 1 ? " squad" : " squads"}</span>
    </span>
  );
}

// mock: înlocuiește cu components/brand/Sticker (Design+Pitch): ca sticker-ul de squad-uri, pe pink
function NewSticker({ top }: { top: string }) {
  return (
    <span className={`absolute ${top} right-2 rotate-3 rounded-sticker bg-pink px-3 py-1.5 text-chip font-bold text-black`}>
      New<span className="sr-only"> night</span>
    </span>
  );
}

const LOOKS = {
  featured: { box: "bg-ink", day: "text-lime" },
  more: { box: "border border-snow/20 bg-black", day: "text-pink" },
};

// fără afiș: ziua e titlul țiglei, ca pe un bilet
function DateTile({ event: e, big }: { event: FeedEvent; big: boolean }) {
  const s = e.featured ? LOOKS.featured : LOOKS.more;
  return (
    <span className={`flex aspect-4/5 w-full flex-col justify-between overflow-hidden ${big ? "p-5" : "p-3"} ${s.box}`}>
      <span className="flex flex-col">
        <span className={`font-display tabular-nums ${big ? "text-display-xl" : "text-display-md"} ${s.day}`}>{e.day}</span>
        <span className="text-label uppercase">{e.month}</span>
      </span>
      <span className="flex min-w-0 flex-col">
        <span className={`line-clamp-2 ${big ? "font-display text-title" : "text-body font-bold"}`}>{e.name}</span>
        <span className="truncate text-body-sm text-snow/70">{e.city}</span>
      </span>
    </span>
  );
}

// prima seară featured fără afiș: line-up-ul e afișul. Pe pink totul e text black opac
// (design-system: fără text mic transparent pe roșu/pink)
function HeroTile({ event: e }: { event: FeedEvent }) {
  return (
    <span className="flex aspect-4/5 w-full flex-col justify-between overflow-hidden bg-pink p-5 text-black">
      <span className="flex items-center justify-between gap-2">
        <span className="text-label uppercase">
          {e.day} {e.month}
        </span>
        {e.squads > 0 && (
          <span className="flex items-center gap-1.5 rounded-full bg-black px-3 py-1.5 text-chip text-snow tabular-nums">
            <Users size={16} aria-hidden />
            {e.squads} {e.squads === 1 ? "squad" : "squads"}
          </span>
        )}
      </span>
      <span className="flex flex-col uppercase">
        {e.lineup.slice(0, 3).map((a, i) => (
          <span
            key={a.id}
            className={`break-words font-display ${i > 0 ? "text-title-sm" : a.name.length <= 6 ? "text-display-lg" : "text-display-md"}`}
          >
            {a.name}
          </span>
        ))}
      </span>
      <span className="flex flex-col">
        <span className="text-body font-bold">{e.name}</span>
        <span className="text-body-sm font-semibold">{e.venue}</span>
      </span>
    </span>
  );
}

// cu afiș: afișul întreg (are deja titlul și data pe el), pe un fundal din același afiș, blurat (fără benzi negre),
// cu descrierea scurtă sub el; imaginea generată AI are chip-ul „AI” în colț (Art. 9.2)
function PosterTile({ event: e, cover }: { event: FeedEvent; cover: NonNullable<FeedEvent["cover"]> }) {
  return (
    <span className="relative flex aspect-4/5 w-full flex-col overflow-hidden bg-black">
      {/* eslint-disable-next-line @next/next/no-img-element -- imagine din public/; next/image nu aduce nimic la o singură țiglă */}
      <img src={cover.path} alt="" aria-hidden className="absolute inset-0 size-full scale-125 object-cover opacity-50 blur-xl" />
      {/* eslint-disable-next-line @next/next/no-img-element -- la fel */}
      <img src={cover.path} alt={`${e.name} poster`} className="relative min-h-0 w-full flex-1 object-contain" />
      {cover.credit === AI_CREDIT && <AiChip className="absolute top-3 left-2" />}
      {/* pe țigla mică descrierea are cel mult două rânduri */}
      {e.blurb && <span className="relative line-clamp-2 shrink-0 bg-black px-3 py-1 text-body-sm text-snow/70">{e.blurb}</span>}
    </span>
  );
}

// montajul rulează în țiglă, fără sunet, doar cât se vede pe ecran (nu consumă Wi-Fi-ul sălii degeaba).
// „AI edit”: conținutul generat de AI e etichetat (design-system, Accesibilitate; Art. 9.2)
function DropTile({ drop }: { drop: NonNullable<LastDrop> }) {
  const video = useRef<HTMLVideoElement>(null);
  const inView = useInView(video, { amount: 0.5 });
  const reduce = useReducedMotion();

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    // play() poate fi refuzat (Low Power Mode pe iPhone): atunci țigla rămâne pe primul cadru, ca la reduced motion
    if (inView && !reduce) v.play().catch(() => {});
    else v.pause();
  }, [inView, reduce]);

  return (
    <a
      href={drop.url}
      target="_blank"
      rel="noopener"
      className="relative flex aspect-4/5 w-full flex-col justify-between overflow-hidden bg-black transition-transform duration-150 active:scale-97"
    >
      {/* #t=0.1: Safari arată primul cadru doar cu un timp de start */}
      <video ref={video} src={`${drop.url}#t=0.1`} muted loop playsInline preload="metadata" aria-hidden className="absolute inset-0 size-full object-cover" />
      <span className="relative flex items-center justify-between p-3">
        <span className="rounded-full bg-black px-3 py-1.5 text-chip">AI edit</span>
        <Play size={20} aria-hidden className="shrink-0 fill-current text-lime" />
      </span>
      <span className="relative flex min-w-0 flex-col bg-black px-3 py-2">
        <span className="text-body font-bold">Last DROP</span>
        <span className="truncate text-body-sm text-snow/70">{drop.eventName}</span>
        <span className="sr-only">, opens the video</span>
      </span>
    </a>
  );
}
