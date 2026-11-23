"use client";

import { useMemo, useState } from "react";
import type { Format } from "@/lib/feed";
import { useRadar, useT } from "@/lib/store";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import PageTitle from "@/components/ui/PageTitle";
import FeedView from "@/components/feed/FeedView";
import FormatFilter from "@/components/feed/FormatFilter";
import SourceDirectory from "./SourceDirectory";

type View = "news" | "sources";

/** La scheda "Seguiti": novità dalle fonti che segui e, a fianco, l'elenco delle fonti da seguire. */
export default function Following() {
  const { ready, follows } = useRadar();
  const m = useT();
  const t = m.following;
  const [chosen, setChosen] = useState<View | null>(null);
  const [format, setFormat] = useState<Format>("all");
  const sourceIds = useMemo(() => follows.flatMap((f) => f.ids), [follows]);

  // finché non scegli, si parte dalle novità se segui già qualcuno, dalle fonti altrimenti
  const view: View = chosen ?? (follows.length > 0 ? "news" : "sources");
  const TABS: { id: View; label: string }[] = [
    { id: "news", label: t.tabNews },
    { id: "sources", label: follows.length ? t.tabSourcesCount(follows.length) : t.tabSources },
  ];

  return (
    <>
      <PageTitle eyebrow={t.eyebrow} title={t.title} accent={t.accent} />

      <div role="tablist" aria-label={t.eyebrow} className="mt-5 flex border-[3px] border-cream">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={view === t.id}
            onClick={() => setChosen(t.id)}
            className={`min-h-12 flex-1 font-display text-base font-extrabold uppercase transition-colors duration-150 motion-reduce:transition-none ${
              view === t.id ? "bg-signal text-card-ink" : "bg-surface text-cream active:bg-surface-2"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-4" role="tabpanel">
        {view === "sources" ? (
          <SourceDirectory />
        ) : (
          <>
            {sourceIds.length > 0 && <FormatFilter value={format} onChange={setFormat} />}
            {sourceIds.length > 0 && (
            <FeedView
              sources={sourceIds}
              format={format}
              empty={
                <EmptyState
                  label={t.emptyLabel}
                  title={format === "all" ? t.emptyTitle : t.emptyTitleFormat(m.formats[format].toLowerCase())}
                  text={t.emptyText}
                >
                  <Button className="mt-5" onClick={() => setChosen("sources")}>
                    {t.discover}
                  </Button>
                </EmptyState>
              }
            />
            )}
            {ready && sourceIds.length === 0 && (
              <EmptyState
                label={t.noneLabel}
                title={t.noneTitle}
                text={t.noneText}
              >
                <Button className="mt-5" onClick={() => setChosen("sources")}>
                  {t.choose}
                </Button>
              </EmptyState>
            )}
          </>
        )}
      </div>
    </>
  );
}
