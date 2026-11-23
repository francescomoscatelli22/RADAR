import type { ReactNode } from "react";

/** Titolo di sezione: più grande delle opzioni sotto (le opzioni stanno a 15-16 px, il titolo a 20). */
export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h2 className="mb-3 flex items-center gap-2.5 font-display text-xl font-extrabold leading-tight">
      <i aria-hidden="true" className="block size-2.5 shrink-0 bg-signal" />
      {children}
    </h2>
  );
}
