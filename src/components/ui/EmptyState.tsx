import type { ReactNode } from "react";
import RadarMini from "./RadarMini";
import Readout from "./Readout";

/*
  Stato vuoto ("nessun segnale", "niente salvati"): un radar che gira e non trova niente,
  dentro una cornice a angoli gialli come lo schermo dell'intro.
*/
export default function EmptyState({
  label,
  title,
  text,
  children,
  className = "",
}: {
  label: string;
  title: string;
  text: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`hud-corners relative border-[3px] border-cream bg-surface p-6 text-center shadow-zine ${className}`}>
      <RadarMini size={64} className="mx-auto mb-3 text-signal" />
      <Readout className="text-signal">{label}</Readout>
      <h2 className="mt-3 font-display text-2xl font-extrabold">{title}</h2>
      <p className="mx-auto mt-2 max-w-[30ch] font-accent text-xl italic text-cream-2">{text}</p>
      {children}
    </div>
  );
}
