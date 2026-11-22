/*
  Mini radar: anello, mirino con tacche, lancetta che gira piano (un giro ogni 5 s, come nell'intro)
  e un puntino che si accende quando la lancetta ci passa sopra. Solo SVG + CSS (vedi globals.css):
  nessun JavaScript, quindi costa quasi nulla anche se ce ne sono più d'uno.
  Il colore segue il testo (currentColor). Con "Riduci movimento" la lancetta resta ferma.
*/
export default function RadarMini({ size = 24, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={2.4}
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <circle cx="24" cy="24" r="21" />
      <circle cx="24" cy="24" r="11" strokeWidth={1.6} opacity={0.5} />
      {/* tacche ai quattro punti cardinali */}
      <path d="M24 3v5M24 40v5M3 24h5M40 24h5" strokeWidth={2} />
      {/* lancetta con spicchio di scia */}
      <g className="radar-sweep">
        <path d="M24 24 24 3A21 21 0 0 0 10.5 7.9Z" fill="currentColor" stroke="none" opacity={0.28} />
        <path d="M24 24V3" strokeWidth={2.6} />
      </g>
      <circle cx="24" cy="24" r="2.4" fill="currentColor" stroke="none" />
      {/* puntino: si accende quando la lancetta passa (a ~45°) e svanisce piano */}
      <circle cx="35" cy="13" r="2.6" fill="currentColor" stroke="none" className="radar-blip" />
    </svg>
  );
}
