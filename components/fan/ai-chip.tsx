// Eticheta pentru imaginile și montajele generate cu AI (Art. 9.2): un chip mic pe colț, în locul rândului
// „Imagine generată AI”; pe montajele DROP din Discover și de pe pagina artistului, tot el (discret, dar prezent)
export const AI_CREDIT = "Imagine generată AI";

export function AiChip({ className = "", what = "image" }: { className?: string; what?: "image" | "edit" }) {
  return (
    <span className={`rounded-full bg-black px-3 py-1.5 text-chip text-snow ${className}`}>
      AI<span className="sr-only">-generated {what}</span>
    </span>
  );
}
