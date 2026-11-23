"use client";

import { useState } from "react";
import { radar, useRadar, useT } from "@/lib/store";
import { ROLES } from "@/lib/roles";
import Icon from "@/components/ui/Icon";
import { SectionTitle } from "./SectionTitle";

/*
  "Who are you?": una tendina con il tipo di persona che usa Raidar (studente, sviluppatore, ingegnere…).
  È separata dalla scelta degli interessi: non la cambia e non la precompila. Il ruolo si salva da solo
  nell'archivio (con l'account si sincronizza).
*/

export default function RoleSelect() {
  const t = useT();
  const { role } = useRadar();
  const [open, setOpen] = useState(false);
  const known = ROLES.find((r) => r === role) ?? null;

  return (
    <section aria-label={t.topics.roleAria}>
      <SectionTitle>{t.topics.roleTitle}</SectionTitle>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="role-list"
        className="flex min-h-14 w-full items-center justify-between gap-3 border-[3px] border-cream bg-surface px-4 text-left font-display text-base font-bold shadow-zine-sm"
      >
        <span className={known ? "text-cream" : "text-cream-2"}>{known ? t.topics.roles[known] : t.topics.chooseRole}</span>
        <Icon name="back" size={20} className={`shrink-0 transition-transform duration-150 motion-reduce:transition-none ${open ? "rotate-90" : "-rotate-90"}`} />
      </button>
      {open && (
        <ul id="role-list" className="mt-2 max-h-[min(50dvh,22rem)] overflow-y-auto overscroll-contain border-[3px] border-cream bg-surface">
          {ROLES.map((r) => (
            <li key={r} className="border-b-2 border-cream/15 last:border-b-0">
              <button
                type="button"
                onClick={() => {
                  radar.setRole(r);
                  setOpen(false);
                }}
                aria-current={known === r}
                className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-2 text-left font-display text-base font-bold active:bg-surface-2"
              >
                {t.topics.roles[r]}
                {known === r && <Icon name="check" size={20} strokeWidth={3} className="shrink-0 text-signal" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
