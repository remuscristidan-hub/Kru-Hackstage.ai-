// Numele squad-ului pe cardul erou roz: uppercase, ultimul cuvânt lime (ca „NEON WOLVES” în Figma N3a)
export function SquadName({ name }: { name: string }) {
  const words = name.split(" ");
  const last = words.pop();
  return (
    <p className="font-display text-display-lg text-ink uppercase">
      {words.length > 0 && <>{words.join(" ")} </>}
      <span className="text-lime">{last}</span>
    </p>
  );
}
