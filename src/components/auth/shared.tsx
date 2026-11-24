"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion, type Variants } from "motion/react";
import CodeRain from "@/components/splash/CodeRain";
import Icon from "@/components/ui/Icon";

/*
  Pezzi in comune tra Accedi (AuthForm) e la registrazione a step (SignupWizard):
  stile dei campi, animazioni e sfondo (codice che scorre + anelli del radar).
*/

// campo zine: al tocco il bordo diventa giallo e compare l'ombra dura gialla (si vede bene dove stai scrivendo)
export const FIELD =
  "h-12 w-full border-[3px] border-cream bg-surface px-3 font-display text-base text-cream outline-none placeholder:text-cream-2/70 transition-[border-color,box-shadow] duration-150 focus:border-signal focus:shadow-[4px_4px_0_var(--color-signal)] aria-[invalid=true]:border-accent disabled:opacity-60 motion-reduce:transition-none";

export const LABEL = "mb-1.5 block font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-cream-2";

// pulsante principale disattivato: grigio pieno invece del giallo "sporco" a metà trasparenza
export const CTA_DISABLED = "disabled:opacity-100 disabled:border-cream/25 disabled:bg-surface-2 disabled:text-cream-2 disabled:shadow-none";

/* ---------- animazioni (Motion) ----------
   Un solo "regista": la pagina fa entrare i blocchi uno dopo l'altro (60 ms di distanza),
   ogni blocco sale di poco con una molla morbida. Con "Riduci movimento" solo dissolvenza. */
export function useVariants() {
  const reduce = useReducedMotion();
  return useMemo(() => {
    const group: Variants = {
      hidden: {},
      show: { transition: { staggerChildren: reduce ? 0 : 0.06, delayChildren: reduce ? 0 : 0.08 } },
    };
    const item: Variants = reduce
      ? { hidden: { opacity: 0 }, show: { opacity: 1, transition: { duration: 0.2 } } }
      : {
          hidden: { opacity: 0, y: 18 },
          show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 380, damping: 30 } },
        };
    // ogni parola del titolo sale da dietro un "taglio" invisibile
    const word: Variants = reduce
      ? { hidden: { opacity: 0 }, show: { opacity: 1 } }
      : { hidden: { y: "105%" }, show: { y: "0%", transition: { type: "spring", stiffness: 260, damping: 26 } } };
    // l'adesivo si attacca con un piccolo rimbalzo
    const sticker: Variants = reduce
      ? { hidden: { opacity: 0 }, show: { opacity: 1, rotate: 6 } }
      : {
          hidden: { opacity: 0, scale: 1.8, rotate: -20 },
          show: { opacity: 1, scale: 1, rotate: 6, transition: { type: "spring", stiffness: 420, damping: 14, delay: 0.45 } },
        };
    // il sottotitolo si "scrive" una lettera alla volta, dopo il titolo
    const typeGroup: Variants = {
      hidden: {},
      show: { transition: { staggerChildren: reduce ? 0 : 0.028, delayChildren: reduce ? 0 : 0.55 } },
    };
    const char: Variants = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { duration: 0 } } };
    return { reduce, group, item, word, sticker, typeGroup, char };
  }, [reduce]);
}

/* ---------- testata animata (Accedi e ogni step della registrazione) ----------
   Trattino che respira, titolo a parole che salgono con l'onda di colore sulle lettere,
   frase che si scrive con il cursore, adesivo che si attacca e dondola.
   Va dentro un contenitore con le varianti `group` di useVariants (initial="hidden" animate="show"). */
export function AuthHeader({
  eyebrow,
  title,
  accent,
  sticker,
  className = "",
}: {
  eyebrow: string;
  title: string;
  accent: string;
  sticker: string;
  className?: string;
}) {
  const v = useVariants();
  return (
    <header className={`relative ${className}`}>
      <motion.div variants={v.item} className="flex flex-col items-start gap-2">
        {/* il trattino "respira" come un segnale: sta SOPRA la scritta */}
        <motion.span
          className="h-[3px] w-6 origin-left bg-accent"
          animate={v.reduce ? undefined : { scaleX: [1, 1.8, 1] }}
          transition={{ duration: 1.6, ease: "easeInOut", repeat: Infinity }}
        />
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-accent">{eyebrow}</span>
          <span aria-hidden="true" className="ruler w-20 text-cream-2/50" />
        </div>
      </motion.div>

      <h1
        aria-label={title}
        className="mt-2 font-title text-[clamp(34px,11.5vw,48px)] font-black leading-[1.02] tracking-tight"
      >
        <TitleWords text={title} word={v.word} still={Boolean(v.reduce)} />
      </h1>

      <motion.p
        aria-label={accent}
        variants={v.typeGroup}
        className="mt-2 font-accent text-xl italic leading-snug text-cream-2"
      >
        {Array.from(accent).map((ch, i) => (
          <motion.span key={i} aria-hidden variants={v.char}>
            {ch}
          </motion.span>
        ))}
        {/* cursore: compare quando la frase è scritta, poi lampeggia */}
        {!v.reduce && (
          <motion.span aria-hidden variants={v.char} className="ml-0.5 inline-block">
            <motion.span
              className="inline-block h-[0.9em] w-[2px] translate-y-[0.1em] bg-signal"
              animate={{ opacity: [1, 1, 0, 0] }}
              transition={{
                duration: 1,
                times: [0, 0.5, 0.5, 1],
                repeat: Infinity,
              }}
            />
          </motion.span>
        )}
      </motion.p>

      {/* adesivo a mano, come quelli dell'intro */}
      <motion.span
        aria-hidden
        variants={v.sticker}
        className="absolute -top-3 right-0 rounded-full border-[3px] border-card-ink bg-accent px-3 py-0.5 font-marker text-[15px] text-card-ink shadow-[3px_3px_0_var(--color-card-ink)]"
      >
        {/* dopo essersi attaccato, l'adesivo dondola piano */}
        <motion.span
          className="inline-block"
          animate={v.reduce ? undefined : { rotate: [0, -5, 3, 0], y: [0, -2, 0, 0] }}
          transition={{
            duration: 1.2,
            ease: "easeInOut",
            delay: 1.2,
            repeat: Infinity,
            repeatDelay: 1.8,
          }}
        >
          {sticker}
        </motion.span>
      </motion.span>
    </header>
  );
}

/** Errore che "scuote la testa" (come nel login): si capisce subito che qualcosa non va. */
export function ShakeError({
  id,
  children,
  className = "mt-4 text-[15px]",
}: {
  id?: string;
  children: string;
  className?: string;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.p
      key={children}
      id={id}
      role="alert"
      initial={{ opacity: 0 }}
      animate={reduce ? { opacity: 1 } : { opacity: 1, x: [0, -8, 8, -5, 5, 0] }}
      transition={{ duration: 0.4 }}
      className={`flex items-start gap-2 font-semibold text-accent ${className}`}
    >
      <Icon name="x" size={18} strokeWidth={3} className="mt-0.5 shrink-0" />
      {children}
    </motion.p>
  );
}

/** Titolo: le parole salgono all'ingresso, poi ogni 4 s un'"onda" passa sulle lettere (come il fascio del radar). */
function TitleWords({ text, word, still }: { text: string; word: Variants; still: boolean }) {
  let n = 0; // indice della lettera nell'intero titolo, per far scorrere l'onda da sinistra a destra
  return text.split(" ").map((w, i) => (
    <Fragment key={i}>
      {/* il "taglio" lascia un po' d'aria sopra, così l'onda non viene tagliata */}
      <span aria-hidden className="-mt-[0.2em] inline-block overflow-hidden pb-[0.06em] pt-[0.2em] align-bottom">
        <motion.span variants={word} className="inline-block">
          {Array.from(w).map((ch, j) => {
            const k = n++;
            return (
              <motion.span
                key={j}
                className="inline-block"
                animate={
                  still
                    ? undefined
                    : {
                        y: ["0em", "-0.14em", "0em"],
                        color: ["var(--color-cream)", "var(--color-signal)", "var(--color-cream)"],
                      }
                }
                transition={{
                  duration: 0.55,
                  ease: "easeInOut",
                  delay: 1.1 + k * 0.045,
                  repeat: Infinity,
                  repeatDelay: 3.4,
                }}
              >
                {ch}
              </motion.span>
            );
          })}
        </motion.span>
      </span>
      {/* lo spazio sta fuori dal "taglio": dentro, in fondo a un inline-block, sparirebbe */}{" "}
    </Fragment>
  ));
}

/** Codice che scorre piano sullo sfondo, lo stesso dell'intro ma più tenue (ferma con "Riduci movimento"). */
export function CodeBackdrop({ reduce }: { reduce: boolean }) {
  if (reduce) return null;
  return (
    <div aria-hidden="true" className="splash-dotlayer pointer-events-none opacity-45" style={{ containerType: "size" }}>
      <div
        style={{
          position: "absolute",
          inset: 0,
          ["--u" as string]: "min(calc(100cqw / 390), calc(100cqh / 844))",
        }}
      >
        <CodeRain />
      </div>
    </div>
  );
}

/*
  Puntini del radar: cinque, sparsi su tutto lo schermo del radar, di colori diversi. Ognuno si accende quando la lancetta
  gli passa sopra e svanisce piano. Le posizioni cambiano ogni tre giri, così non sono mai sempre le stesse.
*/
const LAP = 2.8; // secondi per un giro della lancetta (uguale all'animazione qui sotto)
const BLIP_COLORS = ["var(--color-accent)", "var(--color-signal)", "#5ee09a", "#6aa8ff", "#c58bff"];
type Spot = { id: number; x: number; y: number; color: string; delay: number };

function makeSpots(phase: number, seed: number): Spot[] {
  return Array.from({ length: 5 }, (_, i) => {
    const deg = Math.random() * 360; // angolo, in senso orario da "ore 12" (come la lancetta)
    const r = 0.1 + Math.sqrt(Math.random()) * 0.82; // distanza dal centro (radice: così non si affollano al centro)
    const rad = (deg * Math.PI) / 180;
    return {
      id: seed * 100 + i,
      x: 50 + Math.sin(rad) * r * 46,
      y: 50 - Math.cos(rad) * r * 46,
      color: BLIP_COLORS[(i + seed) % BLIP_COLORS.length],
      // accensione quando passa la lancetta: l'angolo, meno il punto in cui è già arrivata
      delay: (((deg / 360) * LAP - phase) % LAP + LAP) % LAP,
    };
  });
}

function Blips({ still }: { still: boolean }) {
  const [spots, setSpots] = useState<Spot[]>([]);
  useEffect(() => {
    const t0 = performance.now();
    let seed = 0;
    const draw = () => setSpots(makeSpots((((performance.now() - t0) / 1000) % LAP), seed++));
    draw();
    if (still) return;
    const timer = window.setInterval(draw, LAP * 3 * 1000);
    return () => window.clearInterval(timer);
  }, [still]);

  return (
    <>
      {spots.map((b) => (
        <motion.span
          key={b.id}
          className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{ left: `${b.x}%`, top: `${b.y}%`, background: b.color, boxShadow: `0 0 10px ${b.color}` }}
          initial={{ opacity: 0 }}
          animate={still ? { opacity: 0.55 } : { opacity: [0, 1, 0.5, 0] }}
          transition={still ? { duration: 0.4 } : { duration: LAP, delay: b.delay, times: [0, 0.04, 0.5, 1], ease: "linear", repeat: Infinity }}
        />
      ))}
    </>
  );
}

/** Anelli del radar che girano piano dietro il titolo: il segno di Raidar, molto in sottofondo. */
export function RadarBackdrop({ still, top = "calc(var(--top-pad) + 8px)" }: { still: boolean; top?: string }) {
  return (
    <motion.div
      aria-hidden
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }}
      // tutto dentro lo schermo: prima metà radar era tagliata e il fascio "spariva" a metà giro.
      // Di norma sta agganciato al margine alto (--top-pad), così segue la testata su ogni modello di telefono
      className="pointer-events-none absolute right-3 size-[min(260px,62vw)]"
      style={{ top }}
    >
      <svg viewBox="0 0 300 300" className="absolute inset-0 size-full">
        {[148, 110, 72, 34].map((r) => (
          <circle key={r} cx="150" cy="150" r={r} fill="none" stroke="var(--color-cream)" strokeOpacity="0.09" strokeWidth="2" />
        ))}
        <line x1="150" y1="2" x2="150" y2="298" stroke="var(--color-cream)" strokeOpacity="0.06" strokeWidth="2" />
        <line x1="2" y1="150" x2="298" y2="150" stroke="var(--color-cream)" strokeOpacity="0.06" strokeWidth="2" />
      </svg>
      {/* fascio che ruota: un giro completo ogni 2,8 s, con una linea netta sul bordo che "spazza" */}
      <motion.div
        className="absolute inset-0 rounded-full"
        style={{ background: "conic-gradient(from 0deg, transparent 0deg, transparent 280deg, rgb(255 210 63 / 0.28) 359deg, rgb(255 210 63 / 0.7) 360deg)" }}
        animate={still ? undefined : { rotate: 360 }}
        transition={{ duration: 2.8, ease: "linear", repeat: Infinity }}
      />
      <Blips still={still} />
    </motion.div>
  );
}
