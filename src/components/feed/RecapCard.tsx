"use client";

import { useEffect, useRef, useState } from "react";
import { dayLabel, shownText } from "@/lib/feed";
import type { RecapResponse } from "@/lib/recap";
import { openSignal } from "@/lib/sheet";
import { useLang, useT } from "@/lib/store";
import { useNow } from "@/lib/clock";
import Icon from "@/components/ui/Icon";
import PixelBar from "@/components/ui/PixelBar";
import Readout from "@/components/ui/Readout";
import { displayTitle } from "./FeedCard";

/*
  "Il radar del giorno" in cima a Per te: un audio di circa un minuto con le 5 notizie più importanti,
  scritto da un modello di testo e letto da un modello vocale (vedi src/lib/server/recap.ts).
  Se quello di oggi è in preparazione si mostra il più recente e si richiede ogni pochi secondi.
*/

const POLL_MS = 6000;
const POLL_MAX = 20;
const MODEL_NAMES: Record<string, string> = { "@cf/google/gemma-4-26b-a4b-it": "Gemma 4", "@cf/deepgram/aura-2-en": "Aura 2" };
const modelName = (id: string) => MODEL_NAMES[id] ?? id.split("/").pop() ?? id;

const clock = (s: number) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "–:––");

function useRecap(lang: string) {
  const [data, setData] = useState<RecapResponse | null>(null);
  useEffect(() => {
    let stop = false;
    let tries = 0;
    let timer: number | undefined;
    const load = async () => {
      try {
        const res = await fetch(`/api/recap?lang=${lang}`);
        if (!res.ok) return;
        const body = (await res.json()) as RecapResponse;
        if (stop) return;
        setData(body);
        if (body.pending && ++tries < POLL_MAX) timer = window.setTimeout(load, POLL_MS);
      } catch {
        // senza rete la card semplicemente non compare
      }
    };
    load();
    return () => {
      stop = true;
      window.clearTimeout(timer);
    };
  }, [lang]);
  return data;
}

export default function RecapCard() {
  const lang = useLang();
  const m = useT();
  const t = m.recap;
  const now = useNow();
  const data = useRecap(lang);
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(NaN);
  const [open, setOpen] = useState(false);

  const recap = data?.recap ?? null;
  if (!data || (!recap && !data.pending)) return null;

  if (!recap) {
    return (
      <div role="status" className="mb-5 mt-3 flex items-center gap-3 border-[3px] border-cream/30 bg-surface px-4 py-3">
        <Readout className="text-cream">{t.preparing}</Readout>
        <PixelBar cells={10} className="w-24" />
      </div>
    );
  }

  const toggle = () => {
    const el = audio.current;
    if (!el) return;
    if (el.paused) void el.play();
    else el.pause();
  };
  const day = dayLabel(`${recap.date}T12:00:00`, now, lang);
  const progress = duration > 0 ? Math.min(1, time / duration) : 0;

  return (
    <section aria-labelledby="recap-title" className="rise relative mb-5 mt-3 border-[3px] border-cream bg-surface shadow-zine">
      <audio
        ref={audio}
        src={recap.audioUrl}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onDurationChange={(e) => setDuration(e.currentTarget.duration)}
      />

      <header className="flex items-center justify-between gap-3 border-b-[3px] border-cream/15 px-4 py-2.5">
        <Readout className="flex items-center gap-2 text-signal">
          <span aria-hidden="true" className={`size-2 rounded-full bg-signal ${playing ? "animate-pulse" : ""}`} />
          {t.eyebrow} · {day}
        </Readout>
        {data.pending && <Readout className="text-cream-2">{t.preparingNext}</Readout>}
      </header>

      <div className="flex items-center gap-4 px-4 pt-4">
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? t.pause : t.play}
          className="grid size-14 shrink-0 place-items-center rounded-full border-[3px] border-card-ink bg-signal text-card-ink shadow-zine-sm transition-[transform,box-shadow] duration-100 active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
        >
          <Icon name={playing ? "pause" : "play"} size={24} filled className={playing ? "" : "translate-x-0.5"} />
        </button>
        <div className="min-w-0">
          <h2 id="recap-title" className="font-display text-2xl font-extrabold leading-tight tracking-tight">
            {t.title}
          </h2>
          <p className="font-accent text-lg italic leading-snug text-cream-2">{t.accent(recap.items.length)}</p>
        </div>
      </div>

      <div className="flex items-center gap-3 px-4 pt-4">
        <span className="w-9 font-mono text-[11px] font-bold tabular-nums text-cream-2">{clock(time)}</span>
        <div className="relative h-6 flex-1">
          <div aria-hidden="true" className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 bg-cream/15">
            <div className="h-full bg-signal" style={{ width: `${progress * 100}%` }} />
          </div>
          <input
            type="range"
            min={0}
            max={Number.isFinite(duration) ? duration : 0}
            step={1}
            value={time}
            aria-label={t.seek}
            onChange={(e) => {
              const el = audio.current;
              if (el) el.currentTime = Number(e.target.value);
            }}
            className="absolute inset-0 w-full cursor-pointer opacity-0"
          />
        </div>
        <span className="w-9 text-right font-mono text-[11px] font-bold tabular-nums text-cream-2">{clock(duration)}</span>
      </div>

      {/* chiusa la card resta bassa (sugli schermi piccoli si vede anche il feed sotto): testo e segnali con un tocco */}
      <button
        type="button"
        aria-expanded={open}
        aria-controls="recap-more"
        onClick={() => setOpen((o) => !o)}
        className="mt-3 flex min-h-11 w-full items-center gap-2 border-t-[3px] border-cream/15 px-4 font-mono text-[11px] font-bold uppercase tracking-wide text-cream"
      >
        <Icon name="article" size={16} />
        <span className="flex-1 text-left">{open ? t.hideText : t.showText(recap.items.length)}</span>
        <Icon name="back" size={14} strokeWidth={3} className={open ? "rotate-90" : "-rotate-90"} />
      </button>

      {open && (
        <div id="recap-more" className="px-4 pb-1">
          {lang !== recap.audioLang && t.voiceNote && <p className="font-reading text-sm italic text-cream-2">{t.voiceNote}</p>}
          <p className="pb-3 pt-2 font-reading text-[15px] leading-relaxed text-cream">{recap.text}</p>
          <Readout className="text-cream-2">{t.sources}</Readout>
          <ol className="mt-2 flex flex-col">
            {recap.items.map((item, i) => (
              <li key={item.id} className="border-t border-cream/10 first:border-t-0">
                <button
                  type="button"
                  onClick={() => openSignal(item)}
                  aria-haspopup="dialog"
                  className="flex min-h-11 w-full items-baseline gap-3 py-2 text-left"
                >
                  <span className="font-mono text-[11px] font-bold text-signal">{String(i + 1).padStart(2, "0")}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-mono text-[11px] font-bold uppercase tracking-wide text-cream-2">{item.source.name}</span>
                    <span className="line-clamp-2 font-display text-[15px] font-bold leading-snug">
                      {displayTitle(item, shownText(item, lang).title)}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
          <p className="border-t border-cream/10 py-2.5 font-mono text-[11px] leading-snug text-cream-2">
            <Icon name="sparkle" size={12} className="mr-1.5 inline -translate-y-px" />
            {t.madeBy(modelName(recap.models.text), modelName(recap.models.voice))}
          </p>
        </div>
      )}
    </section>
  );
}
