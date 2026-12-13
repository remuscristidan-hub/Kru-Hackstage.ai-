// Numele squad-ului pe cardul erou roz: uppercase, ultimul cuvânt lime (ca „NEON WOLVES” în Figma N3a).
// Un cuvânt mai lung de 6 litere („COSTINEȘTI”) nu încape la 64 px pe un telefon de 375 px: atunci 42 px, ca țigla mare
// din Discover. break-words e doar plasa de siguranță pentru un nume și mai lung
const MAX_LARGE_WORD = 6;

export function SquadName({ name }: { name: string }) {
  const words = name.split(" ");
  const size = words.some((w) => w.length > MAX_LARGE_WORD) ? "text-display-md" : "text-display-lg";
  const last = words.pop();
  return (
    <p className={`font-display ${size} break-words text-ink uppercase`}>
      {words.length > 0 && <>{words.join(" ")} </>}
      <span className="text-lime">{last}</span>
    </p>
  );
}
