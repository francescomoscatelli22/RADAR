"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { useRadar, useT } from "@/lib/store";
import { useSyncStatus } from "@/lib/sync";
import type { Format } from "@/lib/feed";
import Button from "@/components/ui/Button";
import Icon from "@/components/ui/Icon";
import PageTitle from "@/components/ui/PageTitle";
import EmptyState from "@/components/ui/EmptyState";
import { FeedCardSkeleton } from "./FeedCard";
import FeedView from "./FeedView";
import FormatFilter from "./FormatFilter";
import RecapCard from "./RecapCard";

/** La scheda "Per te": feed cronologico degli argomenti scelti. */
export default function ForYou() {
  const router = useRouter();
  const { ready, topics } = useRadar();
  const m = useT();
  const t = m.forYou;
  const { user, loading } = useAuth();
  const sync = useSyncStatus();
  // con un account si aspetta di sapere se gli argomenti ci sono già (scelti su un altro dispositivo)
  const waiting = loading || (user !== null && sync !== "ready");
  const [format, setFormat] = useState<Format>("all");

  // chi non ha ancora scelto gli argomenti va prima a sceglierli
  useEffect(() => {
    if (ready && !waiting && topics === null) router.replace("/argomenti");
  }, [ready, waiting, topics, router]);

  if (!ready || topics === null) {
    return (
      <div className="flex flex-col gap-5" aria-hidden="true">
        <FeedCardSkeleton />
        <FeedCardSkeleton />
      </div>
    );
  }

  return (
    <>
      <PageTitle
        eyebrow={t.eyebrow}
        title={t.title}
        accent={t.accent}
        action={
          <Link
            href="/argomenti"
            className="mb-1 inline-flex min-h-11 shrink-0 items-center gap-1.5 border-[3px] border-cream bg-surface px-3 font-mono text-[11px] font-bold uppercase tracking-wide shadow-zine-sm transition-[transform,box-shadow] duration-100 active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
          >
            <Icon name="sliders" size={16} />
            {t.topicsCount(topics.length)}
          </Link>
        }
      />
      <RecapCard />
      <FormatFilter value={format} onChange={setFormat} />
      <FeedView
        topics={topics}
        format={format}
        mix={format === "all"}
        empty={
          <EmptyState
            label={t.emptyLabel}
            title={format === "all" ? t.emptyTitle : t.emptyTitleFormat(m.formats[format].toLowerCase())}
            text={format === "all" ? t.emptyText : t.emptyTextFormat}
          >
            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:justify-center">
              {format !== "all" && (
                <Button variant="ghost" onClick={() => setFormat("all")}>
                  {t.allFormats}
                </Button>
              )}
              <Button href="/argomenti">{t.changeTopics}</Button>
            </div>
          </EmptyState>
        }
      />
    </>
  );
}
