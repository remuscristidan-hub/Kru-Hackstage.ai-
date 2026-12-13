// Eticheta pentru imaginile generate cu AI (Art. 9.2): un chip mic pe colțul imaginii, în locul rândului
// „Imagine generată AI”. Același stil ca „AI edit” pe montajul DROP din Discover
export const AI_CREDIT = "Imagine generată AI";

export function AiChip({ className = "" }: { className?: string }) {
  return (
    <span className={`rounded-full bg-black px-3 py-1.5 text-chip text-snow ${className}`}>
      AI<span className="sr-only">-generated image</span>
    </span>
  );
}
