"use client";

import { Fragment, useEffect, useMemo, useState, type ReactNode } from "react";
import type { TopicNode } from "@/lib/feed";
import { useLang, useT } from "@/lib/store";
import { topicLabel } from "@/lib/topic-labels";
import { AREAS, type AreaKey } from "@/lib/topic-areas";
import Button from "@/components/ui/Button";
import Icon from "@/components/ui/Icon";
import PixelBar from "@/components/ui/PixelBar";
import Readout from "@/components/ui/Readout";
import { SectionTitle } from "./SectionTitle";

/*
  La scelta degli interessi: ricerca + aree (riquadri). Le opzioni di un'area compaiono solo quando la tocchi,
  subito sotto la sua riga; all'inizio non c'è nulla di aperto e nulla di selezionato.
  Lo usano la pagina /argomenti (TopicPicker) e la registrazione a step: un solo posto da mantenere.
  Gli argomenti arrivano dal database (/api/topics): l'elenco è un dato, non codice. Come si raggruppano sullo schermo
  (le aree) sta in lib/topic-areas.ts. Un gruppo del database (es. AI generativa) vale per tutti i suoi sotto-argomenti:
  se li scegli tutti, si salva il gruppo intero (così quelli aggiunti dopo entrano da soli).
  Il ruolo "Who are you?" (RoleSelect) è un'altra cosa e non tocca questa scelta.
*/

export const DEFAULT_TOPICS: string[] = []; // si parte da zero: sceglie l'utente (vuoto = nessun filtro, tutto il feed AI)

type Group = { node: TopicNode; leaves: TopicNode[] };
type Area = { key: AreaKey; leaves: TopicNode[] };

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/**
 * Un argomento: cella di una griglia a due colonne, tutte della stessa larghezza e altezza (come le righe di una tabella),
 * con il nome a sinistra (anche su due righe) e un cerchietto a destra che diventa spunta quando è scelto.
 * Selezionato = giallo segnale; il cerchietto con la spunta c'è anche per chi non distingue i colori.
 */
function TopicOption({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`flex min-h-14 w-full items-center justify-between gap-2 rounded-xl border-[2.5px] py-2 pl-3 pr-2.5 text-left font-display text-[15px] font-bold leading-tight transition-[background-color,color,transform] duration-150 active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 ${
        selected ? "border-cream bg-signal text-card-ink" : "border-cream/35 bg-transparent text-cream"
      }`}
    >
      <span className="min-w-0">{children}</span>
      <span
        aria-hidden="true"
        className={`grid size-6 shrink-0 place-items-center rounded-full border-2 ${selected ? "border-card-ink bg-card-ink text-signal" : "border-cream/35"}`}
      >
        {selected && <Icon name="check" size={14} strokeWidth={3.5} />}
      </span>
    </button>
  );
}

export default function TopicChooser({
  value,
  onChange,
  onReady,
  searchId = "topic-search",
}: {
  value: string[];
  onChange: (next: string[]) => void;
  /** Dice al genitore quando l'elenco è stato caricato (serve ad attivare il pulsante "Avanti"). */
  onReady?: (ready: boolean) => void;
  searchId?: string;
}) {
  const t = useT();
  const lang = useLang();
  const labelOf = (n: TopicNode) => topicLabel(n.slug, n.label, lang); // nome dell'argomento nella lingua scelta

  const [nodes, setNodes] = useState<TopicNode[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [openKey, setOpenKey] = useState<AreaKey | null>(null); // area aperta: all'inizio nessuna

  useEffect(() => {
    const ctrl = new AbortController();
    fetch("/api/topics", { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { topics: TopicNode[] }) => {
        setNodes(d.topics);
        setFailed(false);
      })
      .catch((e) => {
        if (e?.name !== "AbortError") setFailed(true);
      });
    return () => ctrl.abort();
  }, [attempt]);

  useEffect(() => {
    onReady?.(nodes !== null);
  }, [nodes, onReady]);

  // gruppi del database (livello 1) e aree dello schermo (vedi lib/topic-areas.ts)
  const { groups, areas } = useMemo(() => {
    if (!nodes) return { groups: [] as Group[], areas: [] as Area[] };
    const root = nodes.find((n) => n.parent === null) ?? null;
    const sort = (a: TopicNode, b: TopicNode) => a.order - b.order;
    const groups: Group[] = nodes
      .filter((n) => root && n.parent === root.slug)
      .sort(sort)
      .map((node) => ({ node, leaves: nodes.filter((l) => l.parent === node.slug).sort(sort) }));

    const leafBySlug = new Map(groups.flatMap((g) => g.leaves.map((l) => [l.slug, l] as const)));
    const used = new Set<string>();
    const areas: Area[] = [];
    for (const a of AREAS) {
      const leaves = a.slugs.map((s) => leafBySlug.get(s)).filter((l): l is TopicNode => Boolean(l));
      leaves.forEach((l) => used.add(l.slug));
      if (leaves.length) areas.push({ key: a.key, leaves });
    }
    const rest = [...leafBySlug.values()].filter((l) => !used.has(l.slug)); // argomenti nuovi non ancora assegnati a un'area
    if (rest.length) areas.push({ key: "more", leaves: rest });
    return { groups, areas };
  }, [nodes]);

  const selected = useMemo(() => new Set(value), [value]);
  const isOn = (l: TopicNode) => selected.has(l.slug) || (l.parent !== null && selected.has(l.parent));

  /** Tutti i sotto-argomenti scelti, anche quelli che valgono perché è scelto il loro gruppo intero. */
  const expand = () => {
    const on = new Set<string>();
    for (const g of groups) for (const l of g.leaves) if (selected.has(g.node.slug) || selected.has(l.slug)) on.add(l.slug);
    return on;
  };

  /** Salva: un gruppo con tutti i figli scelti vale come gruppo intero, altrimenti si tengono i singoli. */
  const commit = (on: Set<string>) => {
    const known = new Set(groups.flatMap((g) => [g.node.slug, ...g.leaves.map((l) => l.slug)]));
    const next = new Set([...selected].filter((s) => !known.has(s))); // altro (es. un valore vecchio): non si tocca
    for (const g of groups) {
      if (g.leaves.length > 0 && g.leaves.every((l) => on.has(l.slug))) next.add(g.node.slug);
      else g.leaves.forEach((l) => on.has(l.slug) && next.add(l.slug));
    }
    onChange([...next]);
  };

  const toggleLeaf = (leaf: TopicNode) => {
    const on = expand();
    if (!on.delete(leaf.slug)) on.add(leaf.slug);
    commit(on);
  };

  const toggleArea = (a: Area) => {
    const on = expand();
    if (a.leaves.every(isOn)) a.leaves.forEach((l) => on.delete(l.slug));
    else a.leaves.forEach((l) => on.add(l.slug));
    commit(on);
  };

  const q = norm(search.trim());
  const areaLabel = (a: Area) => t.topics.areas[a.key];

  // il pannello con le opzioni si apre subito sotto la riga del riquadro toccato (griglia a 2 colonne)
  const openIdx = areas.findIndex((a) => a.key === openKey);
  const openArea = openIdx < 0 ? null : areas[openIdx];
  const panelAfter = openIdx < 0 ? -1 : Math.min(openIdx % 2 === 0 ? openIdx + 1 : openIdx, areas.length - 1);

  return (
    <>
      {failed && (
        <div className="border-[3px] border-cream bg-surface p-5 text-center shadow-zine" role="alert">
          <p className="font-display text-xl font-extrabold">{t.topics.failedTitle}</p>
          <p className="mt-1 text-cream-2">{t.topics.failedText}</p>
          <Button className="mt-4" onClick={() => setAttempt((a) => a + 1)}>
            <Icon name="refresh" size={18} /> {t.retry}
          </Button>
        </div>
      )}

      {!failed && !nodes && (
        <div role="status" aria-label={t.topics.loading}>
          <div className="mb-4 flex items-center gap-3">
            <Readout>{t.topics.loadingText}</Readout>
            <PixelBar cells={12} className="w-32" />
          </div>
          <div className="grid grid-cols-2 gap-3" aria-hidden="true">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="skeleton h-[76px]" />
            ))}
          </div>
        </div>
      )}

      {nodes && groups.length > 0 && (
        <section aria-label={t.topics.areasTitle}>
          <SectionTitle>{t.topics.areasTitle}</SectionTitle>

          <div className="relative">
            <label htmlFor={searchId} className="sr-only">
              {t.topics.searchLabel}
            </label>
            <Icon name="search" size={20} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-cream-2" />
            <input
              id={searchId}
              type="search"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.topics.searchPlaceholder}
              className="h-12 w-full border-[3px] border-cream bg-surface pl-11 pr-3 font-display text-base text-cream placeholder:text-cream-2/70"
            />
          </div>

          {q ? (
            /* risultati della ricerca: argomenti di tutte le aree, con il nome dell'area sopra */
            <div className="mt-6 flex flex-col gap-5">
              {areas.map((a) => {
                const matches = a.leaves.filter((l) => norm(labelOf(l)).includes(q));
                if (matches.length === 0) return null;
                return (
                  <div key={a.key}>
                    <p className="mb-2 font-mono text-[11px] font-bold uppercase tracking-wide text-cream-2">{areaLabel(a)}</p>
                    <div className="grid grid-cols-2 gap-2">
                      {matches.map((l) => (
                        <TopicOption key={l.slug} selected={isOn(l)} onClick={() => toggleLeaf(l)}>
                          {labelOf(l)}
                        </TopicOption>
                      ))}
                    </div>
                  </div>
                );
              })}
              {areas.every((a) => !a.leaves.some((l) => norm(labelOf(l)).includes(q))) && (
                <p className="py-6 text-center font-accent text-xl italic text-cream-2">{t.topics.none(search)}</p>
              )}
            </div>
          ) : (
            <>
              <p className="mb-3 mt-3 text-[14px] leading-snug text-cream-2">{t.topics.areasHint}</p>
              <div className="grid grid-cols-2 gap-3">
                {areas.map((a, idx) => {
                  const open = a.key === openKey;
                  const picked = a.leaves.filter(isOn).length;
                  return (
                    <Fragment key={a.key}>
                      <button
                        type="button"
                        onClick={() => setOpenKey(open ? null : a.key)}
                        aria-expanded={open}
                        aria-controls={`area-${a.key}`}
                        className={`flex min-h-[76px] flex-col justify-between gap-2 border-[3px] border-cream p-3 text-left transition-colors duration-150 motion-reduce:transition-none ${open ? "bg-cream text-card-ink" : "bg-surface text-cream"}`}
                      >
                        <span className="flex items-start justify-between gap-2">
                          <span className="font-display text-base font-extrabold leading-tight">{areaLabel(a)}</span>
                          <Icon name="back" size={16} strokeWidth={3} className={`mt-0.5 shrink-0 transition-transform duration-150 motion-reduce:transition-none ${open ? "rotate-90" : "-rotate-90"}`} />
                        </span>
                        <span className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wide">
                          {picked > 0 && <span className="inline-flex min-w-6 items-center justify-center bg-signal px-1.5 py-0.5 text-card-ink">{picked}</span>}
                          <span className={open ? "text-card-ink/70" : "text-cream-2"}>{t.topics.total(a.leaves.length)}</span>
                        </span>
                      </button>

                      {idx === panelAfter && openArea && (
                        <section id={`area-${openArea.key}`} className="col-span-2 border-[3px] border-cream bg-surface p-4" aria-label={areaLabel(openArea)}>
                          <div className="mb-3 flex items-center justify-between gap-3">
                            <h3 className="min-w-0 font-display text-lg font-extrabold leading-tight">{areaLabel(openArea)}</h3>
                            <button
                              type="button"
                              onClick={() => toggleArea(openArea)}
                              className="min-h-11 shrink-0 font-mono text-xs font-bold uppercase tracking-wide text-cream underline decoration-signal decoration-2 underline-offset-4"
                            >
                              {openArea.leaves.every(isOn) ? t.topics.clearAll : t.topics.selectAll}
                            </button>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            {openArea.leaves.map((l) => (
                              <TopicOption key={l.slug} selected={isOn(l)} onClick={() => toggleLeaf(l)}>
                                {labelOf(l)}
                              </TopicOption>
                            ))}
                          </div>
                        </section>
                      )}
                    </Fragment>
                  );
                })}
              </div>
            </>
          )}
        </section>
      )}
    </>
  );
}
