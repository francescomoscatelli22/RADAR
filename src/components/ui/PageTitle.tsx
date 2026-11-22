import type { ReactNode } from "react";
import Readout from "./Readout";

/** Titolo di una scheda: etichetta tecnica, titolo grande, frase d'accento in corsivo. */
export default function PageTitle({
  eyebrow,
  title,
  accent,
  action,
}: {
  eyebrow: string;
  title: string;
  accent?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-end justify-between gap-3">
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-accent">
          <i aria-hidden="true" className="block size-2 bg-signal" />
          <Readout>{eyebrow}</Readout>
          <span aria-hidden="true" className="ruler w-20 text-cream-2/50" />
        </p>
        <h1 className="font-title text-[34px] font-black leading-none tracking-tight">{title}</h1>
        {accent && <p className="mt-2 font-accent text-xl italic leading-tight text-cream-2">{accent}</p>}
      </div>
      {action}
    </div>
  );
}
