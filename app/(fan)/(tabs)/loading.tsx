// Pattern-ul de loading (componente.md): skeleton paper, aceleași radius-uri ca elementul final, fără spinner pe tot ecranul.
// Paginile de server (Discover, Battles, squad-ul) nu mai lasă tab-ul vechi pe ecran cât se încarcă cea nouă.
export default function Loading() {
  return (
    <div aria-busy className="flex animate-pulse flex-col gap-4">
      <span className="sr-only">Loading…</span>
      <div aria-hidden className="h-3 w-24 rounded-sticker bg-snow/12" />
      <div aria-hidden className="h-9.5 w-3/4 rounded-sticker bg-snow/12" />
      <div aria-hidden className="h-40 rounded-card bg-snow/12" />
      <div aria-hidden className="h-40 rounded-card bg-snow/12" />
    </div>
  );
}
