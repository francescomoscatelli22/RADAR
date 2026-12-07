"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useReducedMotion } from "motion/react";
import { radar, useRadar, useT } from "@/lib/store";
import Button from "@/components/ui/Button";
import Icon from "@/components/ui/Icon";
import { CodeBackdrop, CTA_DISABLED } from "@/components/auth/shared";
import TopicChooser, { DEFAULT_TOPICS } from "./TopicChooser";
import RoleSelect from "./RoleSelect";

/*
  Scelta degli argomenti (chip), pagina /argomenti. Serve per cambiarli o, se non sono mai stati scelti, per sceglierli.
  Il contenuto (profili, ricerca, categorie) sta in TopicChooser, condiviso con la registrazione a step.
  Stessa impostazione della registrazione (SignupWizard): sfondo con il codice che scorre, intestazione con
  filetto rosso, barra in basso compatta con testo di stato e pulsanti.
*/

export default function TopicPicker() {
  const router = useRouter();
  const t = useT();
  const w = t.auth.wizard;
  const reduce = Boolean(useReducedMotion());
  const { ready, topics: stored } = useRadar();
  const editing = stored !== null;

  const [draft, setDraft] = useState<string[] | null>(null);
  const [loaded, setLoaded] = useState(false);

  const selected = draft ?? stored ?? DEFAULT_TOPICS;
  const count = selected.length;

  const save = () => {
    radar.setTopics(selected);
    // la pagina degli argomenti è lunga: senza questo il feed si aprirebbe già scorso a metà
    window.scrollTo(0, 0);
    router.replace("/");
  };

  return (
    <div
      className="relative mx-auto flex min-h-dvh w-full max-w-[560px] flex-col overflow-hidden px-4"
      // almeno 44px liberi sotto la Dynamic Island anche dove non c'è safe-area (anteprima, browser)
      style={{ paddingTop: "var(--top-pad)" }}
    >
      <CodeBackdrop reduce={reduce} />

      <main className="relative flex-1 pb-40 pt-2">
        <header className="mb-6">
          <div className="mb-2 flex items-center gap-2">
            <span className="h-[3px] w-6 bg-accent" />
            <span className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-accent">
              {editing ? t.topics.editingTag : w.topics.eyebrow}
            </span>
            <span aria-hidden="true" className="ruler w-16 text-cream-2/50" />
          </div>
          <h1 className="font-title text-[clamp(30px,10vw,42px)] font-black leading-[1.05] tracking-tight">
            {editing ? t.topics.titleEditing : t.topics.titleFirst}
          </h1>
          <p className="mt-2 font-accent text-xl italic leading-snug text-cream-2">
            {editing ? t.topics.subEditing : t.topics.subFirst}
          </p>
        </header>

        <RoleSelect />
        <div aria-hidden="true" className="ruler my-8 w-full text-cream/25" />
        <TopicChooser value={selected} onChange={setDraft} onReady={setLoaded} />
      </main>

      {/* barra in basso, compatta (come nella registrazione): testo di stato · pulsanti */}
      <div
        className="fixed inset-x-0 bottom-0 z-30 border-t-[3px] border-cream bg-bg"
        // almeno 16px sotto i pulsanti anche dove non c'è safe-area: gli angoli tondi dello schermo non devono tagliarli
        style={{ paddingBottom: "calc(max(var(--safe-bottom), 16px) + 8px)" }}
      >
        <div className="mx-auto max-w-[560px] px-5 pt-2.5">
          {count > 0 && (
            <div className="flex items-center justify-center gap-3 pb-2.5">
              <span aria-hidden="true" className="ruler w-10 shrink-0 text-cream-2/50" />
              <p className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-cream" aria-live="polite">
                {t.topics.count(count)}
              </p>
              <span aria-hidden="true" className="ruler w-10 shrink-0 text-cream-2/50" />
            </div>
          )}
          <div className="flex items-center gap-3 pr-1">
            {editing && (
              <Link
                href="/"
                className="inline-flex min-h-12 shrink-0 items-center gap-1.5 rounded-full border-2 border-cream/25 px-4 font-mono text-xs font-bold uppercase tracking-wide text-cream-2 transition-colors duration-150 hover:border-cream hover:text-cream active:scale-95 motion-reduce:transition-none"
              >
                <Icon name="back" size={18} /> {t.back}
              </Link>
            )}
            <Button
              onClick={save}
              full={!editing}
              className={`${CTA_DISABLED} ${editing ? "flex-1" : ""}`}
              disabled={!ready || !loaded || count === 0}
            >
              {editing ? t.topics.save : t.topics.start} <Icon name="check" size={18} strokeWidth={3} />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
