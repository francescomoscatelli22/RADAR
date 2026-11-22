/*
  Barra a pixel dell'intro, in versione "in corso": una fila di blocchetti che si accendono uno dopo l'altro
  (giallo, con un lampo corallo). Si usa al posto degli scheletri grigi e dei cerchi che girano.
  Solo CSS (vedi globals.css). Con "Riduci movimento" i blocchetti restano accesi fissi.
*/
export default function PixelBar({ cells = 14, className = "" }: { cells?: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`pixel-bar inline-flex h-5 items-stretch gap-0.5 border-2 border-cream bg-cream/[0.06] p-0.5 shadow-[3px_3px_0_var(--color-accent)] ${className}`}
    >
      {Array.from({ length: cells }, (_, i) => (
        <i key={i} className="pixel-cell block flex-1" style={{ animationDelay: `${(i * 1.2) / cells}s` }} />
      ))}
    </span>
  );
}
