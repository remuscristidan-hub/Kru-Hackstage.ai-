"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Copy } from "lucide-react";
import { primaryButton } from "@/components/fan/fan-button";
import { enter, exit } from "@/components/fan/motion";

// „Copy post text” de pe scenă și din Your drops: textul AI cu hashtag-uri, în clipboard.
// Iconița devine bifă cât ține „Copied” (2 s), ca artistul să vadă de la distanță că a mers
export function CopyPost({ text }: { text: string }) {
  const [copied, setCopied] = useState<boolean | null>(null);

  useEffect(() => {
    if (copied === null) return;
    const id = setTimeout(() => setCopied(null), 2000);
    return () => clearTimeout(id);
  }, [copied]);

  const copy = () =>
    navigator.clipboard.writeText(text).then(
      () => setCopied(true),
      () => setCopied(false),
    );

  return (
    <>
      <button type="button" onClick={copy} className={primaryButton}>
        <span aria-hidden className="relative size-5 shrink-0">
          <AnimatePresence initial={false}>
            <motion.span
              key={copied ? "check" : "copy"}
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.5, transition: exit }}
              transition={enter}
              className="absolute inset-0"
            >
              {copied ? <Check size={20} /> : <Copy size={20} />}
            </motion.span>
          </AnimatePresence>
        </span>
        {copied ? "Copied" : "Copy post text"}
      </button>
      {/* eticheta butonului se schimbă, dar un cititor de ecran nu o reanunță singur */}
      <span role="status" className="sr-only">
        {copied ? "Post text copied." : ""}
      </span>
      {copied === false && (
        <p role="alert" className="text-body font-semibold text-pink">
          Couldn&apos;t copy. Select the text above.
        </p>
      )}
    </>
  );
}
