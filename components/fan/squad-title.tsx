// Numele squad-ului în display, uppercase. Ultimul cuvânt e lime pe o bandă black (ca „NEON WOLVES” în Figma N3a):
// lime direct pe pink nu trece de contrast, deci banda îl duce și pe cardul erou. Pe pagina squad-ului banda se pierde în fundal.
// Mărimea vine din cel mai lung cuvânt, ca la 360 px să încapă pe un rând: „WOLVES” intră în display-lg doar pe pagină,
// „COSTINEȘTI” nici acolo. tight: pe cardul erou (padding-ul cardului ia încă 40 px).
// Pe pagină numele stă deasupra chatului: display-lg doar dacă tot numele încape pe un rând (~6 litere),
// altfel „NEON WOLVES” ar lua 2 rânduri de 64 px și „BASS MAMAS CREW” 3.
// rise: cuvintele intră pe rând (CSS, deci merge și pe pagina de server, înainte de JS)
export function SquadTitle({ name, rise = false, tight = false }: { name: string; rise?: boolean; tight?: boolean }) {
  const words = name.trim().split(/\s+/);
  const longest = Math.max(...words.map((w) => w.length)) + (tight ? 1 : 0);
  const lg = longest <= 6 && (tight || words.join(" ").length <= 6);
  const size = lg ? "text-display-lg" : longest <= 9 ? "text-display-md" : "text-display-sm";
  return (
    <span className={`block font-display break-words uppercase ${size}`}>
      {words.map((word, i) => (
        <span key={i}>
          {i > 0 && " "}
          <span
            style={rise ? { animationDelay: `${50 + i * 50}ms` } : undefined}
            className={`inline-block ${rise ? "animate-rise" : ""} ${i === words.length - 1 ? "-rotate-2 rounded-sticker bg-black px-2 text-lime" : ""}`}
          >
            {word}
          </span>
        </span>
      ))}
    </span>
  );
}
