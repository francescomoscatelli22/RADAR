"use client";

import { useEffect, useMemo, useState, type AnimationEvent, type CSSProperties } from "react";
import SignalCard from "./SignalCard";
import { useOpeningCategories } from "./news";
import CodeRain from "./CodeRain";
import Wordmark from "@/components/ui/Wordmark";
import { useT } from "@/lib/store";
import { ARM_ANGLE, passDelay, u } from "./geometry";
import "./splash.css";

/*
  Schermata iniziale, tradotta dal design Figma "D · Zine · Schermata iniziale (Scuro)".
  Tutto vive in un "artboard" di 390 x 844 unità (come il frame Figma) che si adatta allo schermo:
  ogni misura qui sotto è in unità del frame, e CSS la converte con la variabile --u.

  Fasi (stage):
   - intro:   radar in loop, mini-card "catturate", frasi che ruotano, invito a toccare
   - menu:    il radar si rimpicciolisce e compaiono Accedi / Registrati / Continua con Google
   - leaving: uscita verso la pagina scelta (foro circolare)
*/

export type Stage = "intro" | "menu" | "leaving";


// ---------- radar (viewBox 300, centro 150,150) ----------
const C = 150;

// Puntini: ognuno orbita attorno al centro con raggio, verso e velocità propri
// (angolo di partenza a0 in gradi, periodo in secondi, dir = 1 orario / -1 antiorario).
// Compaiono quando la lancetta li "illumina" per la prima volta, poi continuano a muoversi.
const BLIPS = [
  { r: 67, a0: -141, period: 9, dir: 1, ping: true, pingDur: 2.4 },
  { r: 58, a0: 31, period: 6.5, dir: -1, ping: true, pingDur: 2 },
  { r: 92, a0: 90, period: 12, dir: 1, ping: false, pingDur: 0 },
  { r: 114, a0: -22, period: 16, dir: -1, ping: true, pingDur: 2.8 },
].map((b) => {
  const rad = (b.a0 * Math.PI) / 180;
  const x = C + b.r * Math.cos(rad);
  const y = C + b.r * Math.sin(rad);
  return { ...b, x, y, delay: passDelay(x - C, y - C) };
});

// raggio dello schermo radar (il bordo con la scala dei gradi)
const R = 138.5;
const polar = (r: number, deg: number) => {
  const rad = (deg * Math.PI) / 180;
  return { x: +(C + r * Math.cos(rad)).toFixed(2), y: +(C + r * Math.sin(rad)).toFixed(2) };
};

// scia dietro la lancetta: 24 spicchi da 4°, sempre più trasparenti (lunga e morbida, come nell'intro)
const TRAIL = Array.from({ length: 24 }, (_, k) => {
  const opacity = 0.34 * Math.pow(1 - k / 24, 2.2);
  const a = polar(R, ARM_ANGLE - 4 * (k + 1));
  const b = polar(R, ARM_ANGLE - 4 * k);
  return { opacity, d: `M${C} ${C} L${a.x} ${a.y} A${R} ${R} 0 0 1 ${b.x} ${b.y} Z` };
});

// tacche sul bordo: una ogni 5°, lunghe e gialle ogni 30°, medie ogni 10° (angoli misurati da ore 12, come in un vero radar)
const TICKS = Array.from({ length: 72 }, (_, k) => {
  const deg = k * 5;
  const len = deg % 30 === 0 ? 13 : deg % 10 === 0 ? 8 : 4;
  const a = polar(R, deg - 90);
  const b = polar(R - len, deg - 90);
  return { k, major: deg % 30 === 0, x1: a.x, y1: a.y, x2: b.x, y2: b.y };
});

// numeri dei gradi fuori dal bordo: N, 030, 060…
const DEGREES = Array.from({ length: 12 }, (_, k) => {
  const deg = k * 30;
  const p = polar(R + 14, deg - 90);
  return { deg, x: p.x, y: p.y, text: deg === 0 ? "N" : String(deg).padStart(3, "0") };
});

// tacche sugli assi del mirino, una ogni 17 unità
const AXIS = Array.from({ length: 15 }, (_, k) => (k - 7) * 17).filter((d) => d !== 0);

// ---------- frasi che ruotano ogni 3 secondi, ognuna in un punto diverso ----------
const PHRASES = [
  "meno rumore, più segnali",
  "capta ciò che conta",
  "il tuo radar sull'AI",
  "l'AI che ti interessa",
  "solo ciò che scegli tu",
  "il tuo feed sull'AI",
  "l'AI, in tempo reale",
  "sempre un passo avanti",
  "il futuro, in anteprima",
];
// Interruttore: metti true per rimostrare i blocchi con le frasi che cambiano ogni 3 secondi.
const SHOW_PHRASES = false;
const PHRASE_MS = 3000;
const PHRASE_COLORS = [
  "--color-card-article",
  "--color-accent",
  "--color-card-audio",
  "--color-card-post",
  "--color-card-thread",
  "--color-card-code",
];

type Slot = { left?: number; right?: number; top: number; rot: number; w: number };
// Posti liberi (la schermata è pulita: titolo in alto, radar, una card, invito a toccare).
// intro: sotto la card a sinistra → in alto a sinistra, sotto il titolo → sotto la card a destra
const SLOTS_INTRO: Slot[] = [
  { left: 24, top: 624, rot: -2, w: 300 },
  { left: 22, top: 130, rot: -3, w: 235 },
  { right: 22, top: 628, rot: 3, w: 300 },
];
// menu: solo sotto i pulsanti, a destra e a sinistra (tra titolo e pulsanti sta il radar)
const SLOTS_MENU: Slot[] = [
  { right: 22, top: 656, rot: 3, w: 340 },
  { left: 22, top: 656, rot: -3, w: 340 },
];

// ---------- nastri: ogni voce è diversa, niente ripetizioni dentro un giro ----------
const DOTS = ["--color-accent", "--color-card-article", "--color-platform-post", "--color-card-audio"];

function Tape({
  items,
  className,
  seconds,
}: {
  items: string[];
  className: string;
  seconds: number; // durata di un giro completo: più voci = giro più lento
}) {
  // due gruppi identici: il primo scorre via mentre il secondo entra, senza stacchi
  return (
    <div className={`splash-tape ${className}`} aria-hidden="true">
      <div className="splash-tape-track" style={{ animationDuration: `${seconds}s` }}>
        {[0, 1].map((g) => (
          <div key={g} className="splash-tape-group">
            {items.map((t, i) => (
              <span key={t}>
                {t}
                <i style={{ background: `var(${DOTS[i % DOTS.length]})` }} />
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

// Logo "G" di Google (4 colori ufficiali)
function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" width={u(22)} height={u(22)} aria-hidden="true" focusable="false">
      <path
        fill="#EA4335"
        d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"
      />
      <path
        fill="#FBBC05"
        d="M10.5 28.7c-.5-1.5-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"
      />
    </svg>
  );
}

// Logo di GitHub (Octocat, in tinta col testo)
function GitHubLogo() {
  return (
    <svg viewBox="0 0 16 16" width={u(22)} height={u(22)} aria-hidden="true" focusable="false" fill="currentColor">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

export default function Splash({
  stage,
  note,
  onStart,
  onChoose,
  onSocial,
  onExited,
}: {
  stage: Stage;
  note: string | null; // messaggio breve sotto i pulsanti (es. Google non ancora collegato)
  onStart: () => void;
  onChoose: (href: string) => void;
  onSocial: (provider: "google" | "github") => void;
  onExited: () => void;
}) {
  const [tick, setTick] = useState(0);
  // colore dei pallini del radar: a ogni nuova card ne prende il colore uno diverso, a turno (n serve a rilanciare l'anello)
  const [tints, setTints] = useState<({ color: string; n: number } | null)[]>(() => BLIPS.map(() => null));
  const tintBlip = (n: number, color: string) => {
    const target = n % BLIPS.length;
    setTints((prev) => prev.map((t, i) => (i === target ? { color, n } : t)));
  };
  // le due strisce in fondo: i settori AI mescolati a ogni apertura, divisi in due liste senza voci in comune
  const t = useT().splash;
  const opening = useOpeningCategories();
  const tapeA = useMemo(() => opening.filter((_, i) => i % 2 === 0), [opening]);
  const tapeB = useMemo(() => opening.filter((_, i) => i % 2 === 1), [opening]);

  useEffect(() => {
    if (!SHOW_PHRASES) return; // frasi spente: niente timer inutile
    const id = setInterval(() => setTick((t) => t + 1), PHRASE_MS);
    return () => clearInterval(id);
  }, []);

  // animationend risale da tutti i figli: ci interessa solo la fine dell'apertura a foro
  // (o della dissolvenza, se l'utente ha "Riduci movimento")
  const handleEnd = (e: AnimationEvent<HTMLDivElement>) => {
    if (
      stage === "leaving" &&
      (e.animationName === "sp-reveal" || e.animationName === "sp-fade-out")
    ) {
      onExited();
    }
  };

  const menu = stage !== "intro";
  const slots = menu ? SLOTS_MENU : SLOTS_INTRO;
  const slot = slots[tick % slots.length];
  const phraseStyle = {
    ...(slot.left !== undefined ? { left: u(slot.left) } : { right: u(slot.right ?? 0) }),
    top: u(slot.top),
    maxWidth: u(slot.w),
    "--rot": `${slot.rot}deg`,
    "--bg": `var(${PHRASE_COLORS[tick % PHRASE_COLORS.length]})`,
    // la prima frase entra dopo che il radar si è disegnato
    // (e dura meno, per cambiare comunque dopo 3 secondi dall'apertura)
    animationDelay: tick === 0 && !menu ? "0.9s" : "0s",
    animationDuration: tick === 0 && !menu ? "2.1s" : "3s",
  } as unknown as CSSProperties;

  return (
    <div
      className={`splash ${stage === "leaving" ? "splash-leaving" : ""}`}
      data-stage={stage}
      role="region"
      aria-label={t.region}
      onAnimationEnd={handleEnd}
    >
      <div className="splash-hole" />
      <div className="splash-content">
        {/* In intro, tutto lo schermo è un unico grande pulsante "tocca per accedere" */}
        {stage === "intro" && (
          <button
            type="button"
            className="splash-tap"
            aria-label={t.tapToSignIn}
            onClick={onStart}
          />
        )}

        {/* sfondo: codice Python che scorre piano (due strati identici e sincronizzati).
            Il primo è fioco e sempre visibile; il secondo è più luminoso e si vede solo
            dentro un anello che si allarga dal radar, come un ping: il codice "si accende" al suo passaggio. */}
        <div className="splash-dotlayer">
          <CodeRain />
        </div>
        <div className="splash-dotlayer splash-dotlayer-wave">
          <CodeRain bright />
        </div>

        <div className="splash-art">
          {/* ---------- radar: nel menu si rimpicciolisce e sale ---------- */}
          <div className="splash-cluster">
            <svg
              className="splash-radar"
              viewBox="0 0 300 300"
              aria-hidden="true"
              focusable="false"
              style={{ left: u(60), top: u(211), width: u(270), height: u(270) }}
            >
              <defs>
                <radialGradient id="splash-scope-glow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="var(--color-card-article)" stopOpacity="0.1" />
                  <stop offset="70%" stopColor="var(--color-card-article)" stopOpacity="0.03" />
                  <stop offset="100%" stopColor="var(--color-card-article)" stopOpacity="0" />
                </radialGradient>
              </defs>
              {/* piastra e disco: schermo scuro con un velo di luce al centro */}
              <circle cx={C} cy={C} r={R + 7.5} fill="rgba(255,253,245,0.03)" className="splash-shadow" />
              <circle cx={C} cy={C} r={R} fill="#0d0d0d" />
              <circle cx={C} cy={C} r={R} fill="url(#splash-scope-glow)" />
              {/* mirino con le tacche */}
              <g stroke="var(--color-cream)" strokeWidth="1" opacity="0.22">
                <line x1={C - R} y1={C} x2={C + R} y2={C} />
                <line x1={C} y1={C - R} x2={C} y2={C + R} />
              </g>
              <g stroke="var(--color-cream)" strokeWidth="1" opacity="0.4">
                {AXIS.map((d) => (
                  <g key={d}>
                    <line x1={C + d} y1={C - 3} x2={C + d} y2={C + 3} />
                    <line x1={C - 3} y1={C + d} x2={C + 3} y2={C + d} />
                  </g>
                ))}
              </g>
              {/* anelli di distanza, sottili, che si disegnano dal centro verso l'esterno */}
              <g fill="none" stroke="var(--color-cream)" strokeWidth="1" opacity="0.22">
                {[R / 4, R / 2, (R * 3) / 4].map((r, i) => (
                  <circle
                    key={r}
                    className="splash-ring"
                    cx={C}
                    cy={C}
                    r={r}
                    pathLength={1}
                    transform={`rotate(-90 ${C} ${C})`}
                    style={{ animationDelay: `${i * 0.12}s` }}
                  />
                ))}
              </g>
              {/* bordo e scala dei gradi */}
              <circle cx={C} cy={C} r={R} fill="none" stroke="var(--color-cream)" strokeOpacity="0.6" strokeWidth="2" />
              <circle cx={C} cy={C} r={R + 7.5} fill="none" stroke="var(--color-cream)" strokeOpacity="0.18" strokeWidth="1" />
              <g strokeLinecap="round">
                {TICKS.map((t) => (
                  <line
                    key={t.k}
                    x1={t.x1}
                    y1={t.y1}
                    x2={t.x2}
                    y2={t.y2}
                    stroke={t.major ? "var(--color-card-article)" : "var(--color-cream)"}
                    strokeOpacity={t.major ? 0.9 : 0.45}
                    strokeWidth={t.major ? 2 : 1}
                  />
                ))}
              </g>
              <g
                fontFamily="var(--font-martian), ui-monospace, monospace"
                fontWeight={700}
                fontSize={8}
                letterSpacing="0.06em"
                textAnchor="middle"
                dominantBaseline="central"
              >
                {DEGREES.map((d) => (
                  <text
                    key={d.deg}
                    x={d.x}
                    y={d.y}
                    fill={d.deg === 0 ? "var(--color-card-article)" : "var(--color-cream)"}
                    fillOpacity={d.deg === 0 ? 1 : 0.6}
                  >
                    {d.text}
                  </text>
                ))}
              </g>
              {/* lancetta + scia morbida: ruotano insieme */}
              <g className="splash-sweep">
                {TRAIL.map((t, i) => (
                  <path key={i} d={t.d} fill="var(--color-card-article)" opacity={t.opacity} />
                ))}
                <line
                  x1={C}
                  y1={C}
                  x2="247.9"
                  y2="52.1"
                  stroke="var(--color-card-article)"
                  strokeOpacity="0.28"
                  strokeWidth="7"
                  strokeLinecap="round"
                />
                <line x1={C} y1={C} x2="247.9" y2="52.1" stroke="var(--color-card-article)" strokeWidth="2.2" strokeLinecap="round" />
              </g>
              {/* puntini in movimento: ogni gruppo ruota attorno al centro, il "ping" si muove con lui */}
              {BLIPS.map((b, i) => {
                const color = tints[i]?.color ?? "var(--color-accent)";
                return (
                  <g
                    key={i}
                    className="splash-orbit"
                    style={{
                      animationDuration: `${b.period}s`,
                      animationDirection: b.dir < 0 ? "reverse" : "normal",
                    }}
                  >
                    {b.ping && (
                      <circle
                        className="splash-ping"
                        cx={b.x}
                        cy={b.y}
                        r={19}
                        fill="none"
                        stroke={color}
                        strokeWidth="2"
                        style={{ animationDelay: `${b.delay}s`, animationDuration: `${b.pingDur}s` }}
                      />
                    )}
                    {/* alone luminoso + puntino: acceso, come il fosforo di un vero radar */}
                    <circle className="splash-blip" cx={b.x} cy={b.y} r={11} fill={color} opacity={0.22} style={{ animationDelay: `${b.delay}s` }} />
                    <circle className="splash-blip" cx={b.x} cy={b.y} r={6} fill={color} style={{ animationDelay: `${b.delay}s` }} />
                    {/* a ogni nuova card, il pallino scelto lancia un anello del colore della card */}
                    {tints[i] && (
                      <circle
                        key={tints[i].n}
                        className="splash-flash"
                        cx={b.x}
                        cy={b.y}
                        r={9}
                        fill="none"
                        stroke={tints[i].color}
                        strokeWidth="3.5"
                      />
                    )}
                  </g>
                );
              })}
              {/* il centro: un puntino giallo che pulsa */}
              <circle className="splash-core" cx={C} cy={C} r={8} fill="var(--color-card-article)" opacity={0.25} />
              <circle className="splash-core" cx={C} cy={C} r={4.5} fill="var(--color-card-article)" />
            </svg>
          </div>

          {/* ---------- una sola card in evidenza, che cambia ogni 3,5 secondi ---------- */}
          <SignalCard onShow={tintBlip} />

          {/* ---------- nome e sottotitolo: gli stessi dell'intro, nello stesso punto ---------- */}
          <div className="splash-name" aria-hidden="true">
            <Wordmark />
          </div>
          <p className="splash-sub">
            {t.subBefore}
            <span>AI</span>
            {t.subAfter}
          </p>

          {/* ---------- frase che ruota (spenta per ora: vedi SHOW_PHRASES) ---------- */}
          {SHOW_PHRASES && (
            <p
              key={`${menu ? "m" : "i"}-${tick}`}
              className="splash-phrase"
              style={phraseStyle}
              aria-hidden="true"
            >
              {PHRASES[tick % PHRASES.length]}
            </p>
          )}

          {/* ---------- invito a toccare (solo intro) ---------- */}
          <div className="splash-hint" aria-hidden="true">
            <i />
            {t.tapToSignIn}
          </div>

          {/* ---------- pulsanti (solo menu) ---------- */}
          <div className="splash-actions">
            <button
              type="button"
              className="splash-btn splash-btn-primary"
              style={{ "--d": "0.1s", top: u(380) } as CSSProperties}
              tabIndex={menu ? 0 : -1}
              onClick={() => onChoose("/accedi")}
            >
              {t.signIn}
            </button>
            <button
              type="button"
              className="splash-btn splash-btn-secondary"
              style={{ "--d": "0.2s", top: u(458) } as CSSProperties}
              tabIndex={menu ? 0 : -1}
              onClick={() => onChoose("/registrati")}
            >
              {t.signUp}
            </button>
            <span className="splash-sticker splash-sticker-first" style={{ left: u(306), top: u(462), "--rot": "-6deg" } as CSSProperties}>
              {t.firstTime}
            </span>
            <button
              type="button"
              className="splash-btn splash-btn-google"
              style={{ "--d": "0.3s", top: u(536) } as CSSProperties}
              tabIndex={menu ? 0 : -1}
              onClick={() => onSocial("google")}
            >
              <GoogleLogo />
              {t.withGoogle}
            </button>
            <button
              type="button"
              className="splash-btn splash-btn-github"
              style={{ "--d": "0.4s", top: u(614) } as CSSProperties}
              tabIndex={menu ? 0 : -1}
              onClick={() => onSocial("github")}
            >
              <GitHubLogo />
              {t.withGithub}
            </button>
            <button
              type="button"
              className="splash-guest"
              style={{ "--d": "0.5s", top: u(680) } as CSSProperties}
              tabIndex={menu ? 0 : -1}
              onClick={() => onChoose("/argomenti")}
            >
              {t.guest} →
            </button>
            <p className="splash-note" role="status" style={{ top: u(722) }}>
              {note}
            </p>
          </div>

          {/* ---------- nastri incrociati ---------- */}
          <Tape items={tapeB} className="splash-tape-b" seconds={Math.round(tapeB.length * 4.2)} />
          <Tape items={tapeA} className="splash-tape-a" seconds={Math.round(tapeA.length * 4.2)} />
        </div>
      </div>
    </div>
  );
}
