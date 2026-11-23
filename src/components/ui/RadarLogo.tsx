/*
  Logo di Raidar: lo stesso schermo radar della schermata iniziale (disco scuro, bordo con tacche,
  anelli, mirino, lancetta gialla con scia, puntini colorati), in versione piccola per la testata.
  La lancetta gira piano come nello splash (5 s a giro, classe .radar-sweep in globals.css);
  con "Riduci movimento" resta ferma. Solo SVG + CSS: nessun JavaScript.
  Le icone dell'app (public/icons) si rifanno con `node scripts/make-icons.mjs`.
*/
const C = 150;
const R = 138.5;
const ARM = -45;

const polar = (r: number, deg: number) => {
  const rad = (deg * Math.PI) / 180;
  return { x: +(C + r * Math.cos(rad)).toFixed(2), y: +(C + r * Math.sin(rad)).toFixed(2) };
};

// scia: 12 spicchi da 8° sempre più trasparenti
const TRAIL = Array.from({ length: 12 }, (_, k) => {
  const a = polar(R, ARM - 8 * (k + 1));
  const b = polar(R, ARM - 8 * k);
  return { opacity: 0.5 * Math.pow(1 - k / 12, 2), d: `M${C} ${C}L${a.x} ${a.y}A${R} ${R} 0 0 1 ${b.x} ${b.y}Z` };
});

// tacche gialle ogni 30° (le altre a 24 px sarebbero solo rumore)
const MAJOR = Array.from({ length: 12 }, (_, k) => {
  const a = polar(R, k * 30 - 90);
  const b = polar(R - 24, k * 30 - 90);
  return { k, ...a, x2: b.x, y2: b.y };
});

const BLIPS = [
  { r: 67, a: -141, color: "var(--color-accent)" },
  { r: 58, a: 31, color: "var(--color-card-post)" },
  { r: 92, a: 90, color: "var(--color-card-audio)" },
  { r: 114, a: -22, color: "var(--color-card-thread)" },
].map((b) => ({ ...b, ...polar(b.r, b.a) }));

const tip = polar(R, ARM);

export default function RadarLogo({ size = 28, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 300 300"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <circle cx={C} cy={C} r={R} fill="#0d0d0d" />
      <g fill="none" stroke="var(--color-cream)" strokeOpacity="0.3" strokeWidth="6">
        <circle cx={C} cy={C} r={R / 2} />
        <path d={`M${C - R} ${C}H${C + R}M${C} ${C - R}V${C + R}`} />
      </g>
      <circle cx={C} cy={C} r={R} fill="none" stroke="var(--color-cream)" strokeOpacity="0.7" strokeWidth="10" />
      <g stroke="var(--color-card-article)" strokeWidth="10" strokeLinecap="round">
        {MAJOR.map((t) => (
          <line key={t.k} x1={t.x} y1={t.y} x2={t.x2} y2={t.y2} />
        ))}
      </g>
      <g className="radar-sweep">
        {TRAIL.map((t, i) => (
          <path key={i} d={t.d} fill="var(--color-card-article)" opacity={t.opacity} />
        ))}
        <line x1={C} y1={C} x2={tip.x} y2={tip.y} stroke="var(--color-card-article)" strokeWidth="12" strokeLinecap="round" />
      </g>
      {BLIPS.map((b) => (
        <circle key={b.r} cx={b.x} cy={b.y} r={20} fill={b.color} />
      ))}
      <circle cx={C} cy={C} r={14} fill="var(--color-card-article)" />
    </svg>
  );
}
