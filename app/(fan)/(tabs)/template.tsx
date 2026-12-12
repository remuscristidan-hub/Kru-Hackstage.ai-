// tab nou (Discover → Squads etc.): conținutul apare cu un fade scurt. Doar opacitate:
// un transform ar face din div containerul elementelor fixed din pagină (overlay-uri, sheet-uri) cât ține animația.
// Nu se reface la Discover → seară (segment mai adânc) și nici la ?view=map
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-1 flex-col gap-4 animate-fade-in">{children}</div>;
}
