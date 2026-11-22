import type { ReactNode } from "react";

/** Scritta da strumento: mono, maiuscola, spaziata (come "CAPTO SEGNALI…" nell'intro). */
export default function Readout({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span className={`font-mono text-[11px] font-bold uppercase leading-none tracking-[0.16em] ${className}`}>{children}</span>
  );
}
