"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { poolFor, type Item, type Type } from "./news";
import { u } from "./geometry";
import { useLang, useT } from "@/lib/store";

/*
  La card in evidenza sotto il radar: UNA sola alla volta, grande e leggibile.
  Ogni 3,5 secondi esce e ne entra un'altra, di un formato diverso
  (video, post, articolo, thread, release, podcast) e con una notizia diversa.
  Le notizie sono di esempio (vedi news.ts).
*/

const CENTER = { x: 195, y: 538 };
// ogni card arriva con una piccola inclinazione e uno spostamento diversi
const TILTS = [-2, 1.5, -1.5, 2];
const SHIFTS = [0, -6, 5, -4];

const FIRST_DELAY_S = 0.9; // la prima card entra dopo che il radar si è disegnato
const CHANGE_MS = 3500; // poi cambia ogni 3,5 secondi (1,5 in più di prima: si legge con calma)

export const COLOR: Record<Type, string> = {
  video: "--color-card-video",
  post: "--color-card-post",
  article: "--color-card-article",
  thread: "--color-card-thread",
  release: "--color-card-code",
  audio: "--color-card-audio",
};

// adesivo di ogni formato (il post ha il nastro adesivo); il testo viene dal dizionario (lib/i18n.ts)
const STICKER: Record<Type, { text: "new" | "read" | "hot" | "onAir"; cls: string; rot: number } | null> = {
  video: { text: "new", cls: "splash-sticker-new", rot: 8 },
  post: null,
  article: { text: "read", cls: "splash-sticker-hot", rot: 7 },
  thread: { text: "hot", cls: "splash-sticker-hot", rot: 10 },
  release: { text: "new", cls: "splash-sticker-new", rot: 8 },
  audio: { text: "onAir", cls: "splash-sticker-hot", rot: 7 },
};

const WAVE = [8, 18, 12, 24, 9, 16, 28, 13, 20, 8, 17, 11, 25, 14, 9, 19, 12, 22, 10, 16, 8, 21, 13, 9];

type Live = { idx: number; n: number; life: number; delay: number };

function Play({ size = 14 }: { size?: number }) {
  return (
    <svg viewBox="0 0 10 10" width={u(size)} height={u(size)} aria-hidden="true" focusable="false">
      <path d="M2 0L10 5L2 10Z" fill="#000" />
    </svg>
  );
}

// prossima notizia: formato diverso da quello attuale e da quello prima
function pickNext(pool: Item[], current: Item, previous: Item | null, cursor: number) {
  for (let i = 1; i <= pool.length; i++) {
    const idx = (cursor + i) % pool.length;
    const it = pool[idx];
    if (it.type !== current.type && it.type !== previous?.type && it.id !== current.id) return idx;
  }
  return (cursor + 1) % pool.length;
}

function Body({ item }: { item: Item }) {
  const t = useT().splash;
  switch (item.type) {
    case "video":
      return (
        <div className="hc-row">
          <div className="hc-thumb">
            <i className="hc-sq" />
            <i className="hc-sun" />
            <i className="hc-play">
              <Play />
            </i>
          </div>
          <div className="hc-col">
            <small>{item.tag}</small>
            <b className="hc-title">{item.title}</b>
          </div>
        </div>
      );
    case "post":
      return (
        <>
          <div className="hc-author">
            <i className="hc-avatar">{item.initials}</i>
            <div className="hc-col">
              <b className="hc-name">{item.name}</b>
              <small>{item.role}</small>
            </div>
          </div>
          <p className="hc-body">{item.body}</p>
        </>
      );
    case "article":
      return (
        <>
          <small>{item.tag}</small>
          <b className="hc-headline">{item.title}</b>
          <p className="hc-excerpt">{item.excerpt}</p>
        </>
      );
    case "thread":
      return (
        <div className="hc-row">
          <div className="hc-points">
            <b>{item.points}</b>
            <small>{t.points}</small>
          </div>
          <div className="hc-col">
            <small>{t.hnThread}</small>
            <b className="hc-title">{item.title}</b>
          </div>
        </div>
      );
    case "release":
      return (
        <>
          <small>GITHUB · {item.repo}</small>
          <div className="hc-code">
            <b>{item.version}</b>
            {item.notes.map((n) => (
              <span key={n}>{n}</span>
            ))}
          </div>
        </>
      );
    case "audio":
      return (
        <>
          <small>{item.tag}</small>
          <div className="hc-row">
            <i className="hc-playsq">
              <Play size={18} />
            </i>
            <div className="hc-col">
              <b className="hc-title">{item.title}</b>
              <small>{item.meta}</small>
            </div>
          </div>
          <div className="hc-wave">
            {WAVE.map((h, i) => (
              <i key={i} style={{ height: u(h) }} />
            ))}
          </div>
        </>
      );
  }
}

function Card({ live, item }: { live: Live; item: Item }) {
  const words = useT().splash.sticker;
  const t = item.type;
  const sticker = STICKER[t];
  const tilt = TILTS[live.n % TILTS.length];
  const shift = SHIFTS[live.n % SHIFTS.length];

  return (
    <div
      className="splash-card"
      style={
        {
          left: u(CENTER.x + shift),
          top: u(CENTER.y),
          background: `var(${COLOR[t]})`,
          "--rot": `${tilt}deg`,
          "--delay": `${live.delay}s`,
          "--life": `${live.life}s`,
        } as CSSProperties
      }
    >
      <Body item={item} />
      {sticker && (
        <span
          className={`splash-sticker splash-card-sticker ${sticker.cls}`}
          style={{ "--rot": `${sticker.rot}deg` } as CSSProperties}
        >
          {words[sticker.text]}
        </span>
      )}
      {t === "post" && <span className="splash-tapepiece splash-card-tape" />}
    </div>
  );
}

// onShow: a ogni nuova card dice quale numero è e di che colore (il radar colora un suo pallino dello stesso colore)
export default function SignalCard({ onShow }: { onShow?: (n: number, color: string) => void }) {
  // le notizie di esempio hanno lo stesso ordine in ogni lingua: si ricorda solo il numero della notizia
  const pool = poolFor(useLang());
  const [live, setLive] = useState<Live>({
    idx: 0,
    n: 0,
    life: FIRST_DELAY_S + CHANGE_MS / 1000,
    delay: FIRST_DELAY_S,
  });
  const state = useRef({ current: 0, previous: null as number | null, n: 0 });
  const show = useRef(onShow);
  const poolRef = useRef(pool);
  useEffect(() => {
    show.current = onShow;
    poolRef.current = pool;
  });

  useEffect(() => {
    // con "Riduci movimento" la card resta ferma
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let interval: ReturnType<typeof setInterval> | undefined;
    const advance = () => {
      const s = state.current;
      const list = poolRef.current;
      const idx = pickNext(list, list[s.current], s.previous === null ? null : list[s.previous], s.current);
      s.previous = s.current;
      s.current = idx;
      s.n += 1;
      setLive({ idx, n: s.n, life: CHANGE_MS / 1000, delay: 0 });
      show.current?.(s.n, `var(${COLOR[list[idx].type]})`);
    };

    // la prima card entra dopo FIRST_DELAY_S: il pallino si colora in quel momento
    const first = setTimeout(() => show.current?.(0, `var(${COLOR[poolRef.current[0].type]})`), FIRST_DELAY_S * 1000);

    const start = setTimeout(() => {
      advance();
      interval = setInterval(advance, CHANGE_MS);
    }, (FIRST_DELAY_S + CHANGE_MS / 1000) * 1000);

    return () => {
      clearTimeout(first);
      clearTimeout(start);
      if (interval) clearInterval(interval);
    };
  }, []);

  return (
    <div className="splash-herozone">
      <Card key={live.n} live={live} item={pool[live.idx]} />
    </div>
  );
}
