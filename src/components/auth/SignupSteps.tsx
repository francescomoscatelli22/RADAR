"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { PLATFORM_FORMAT } from "@/lib/feed";
import type { Format } from "@/lib/feed";
import { BRAND_PATHS } from "@/lib/brand-paths";
import { REFERRAL_GROUPS, REFERRAL_OPTIONS, type ReferralOption } from "@/lib/referral";
import type { FeaturedSection } from "@/lib/featured-sources";
import { useT } from "@/lib/store";
import Button from "@/components/ui/Button";
import Icon, { type IconName } from "@/components/ui/Icon";
import PixelBar from "@/components/ui/PixelBar";
import Readout from "@/components/ui/Readout";
import TopicChooser from "@/components/topics/TopicChooser";
import RoleSelect from "@/components/topics/RoleSelect";
import { FIELD, LABEL, ShakeError, useVariants } from "./shared";

/*
  I contenuti dei singoli step della registrazione. Lo stato sta tutto in SignupWizard:
  qui ci sono solo i campi e i pulsanti, che ricevono valori e funzioni dall'alto.
*/

export function FieldError({ id, children }: { id: string; children: string }) {
  return (
    <ShakeError id={id} className="mt-1.5 text-[14px]">
      {children}
    </ShakeError>
  );
}

/* ---------- 1 · nome e cognome ---------- */
export function NameStep({
  first,
  last,
  onFirst,
  onLast,
  onBlur,
  firstError,
  lastError,
}: {
  first: string;
  last: string;
  onFirst: (v: string) => void;
  onLast: (v: string) => void;
  onBlur: (k: "first" | "last") => void;
  firstError?: string;
  lastError?: string;
}) {
  const n = useT().auth.wizard.name;
  const v = useVariants();
  return (
    <div className="flex flex-col gap-4">
      <motion.div variants={v.item}>
        <label htmlFor="w-first" className={LABEL}>
          {n.first}
        </label>
        <input
          id="w-first"
          autoFocus
          type="text"
          autoComplete="given-name"
          autoCapitalize="words"
          enterKeyHint="next"
          spellCheck={false}
          value={first}
          onChange={(e) => onFirst(e.target.value)}
          onBlur={() => onBlur("first")}
          placeholder={n.firstPlaceholder}
          aria-invalid={Boolean(firstError)}
          aria-describedby={firstError ? "w-first-err" : undefined}
          className={FIELD}
        />
        {firstError && <FieldError id="w-first-err">{firstError}</FieldError>}
      </motion.div>
      <motion.div variants={v.item}>
        <label htmlFor="w-last" className={LABEL}>
          {n.last}
        </label>
        <input
          id="w-last"
          type="text"
          autoComplete="family-name"
          autoCapitalize="words"
          enterKeyHint="next"
          spellCheck={false}
          value={last}
          onChange={(e) => onLast(e.target.value)}
          onBlur={() => onBlur("last")}
          placeholder={n.lastPlaceholder}
          aria-invalid={Boolean(lastError)}
          aria-describedby={lastError ? "w-last-err" : undefined}
          className={FIELD}
        />
        {lastError && <FieldError id="w-last-err">{lastError}</FieldError>}
      </motion.div>
    </div>
  );
}

/* ---------- 2 · email ---------- */
export function EmailStep({
  email,
  onEmail,
  onBlur,
  error,
}: {
  email: string;
  onEmail: (v: string) => void;
  onBlur: () => void;
  error?: string;
}) {
  const t = useT().auth;
  const v = useVariants();
  return (
    <motion.div variants={v.item}>
      <label htmlFor="w-email" className={LABEL}>
        {t.email}
      </label>
      <input
        id="w-email"
        autoFocus
        type="email"
        inputMode="email"
        autoComplete="email"
        autoCapitalize="none"
        enterKeyHint="next"
        spellCheck={false}
        value={email}
        onChange={(e) => onEmail(e.target.value)}
        onBlur={onBlur}
        placeholder={t.emailPlaceholder}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? "w-email-err" : undefined}
        className={FIELD}
      />
      {error && <FieldError id="w-email-err">{error}</FieldError>}
    </motion.div>
  );
}

/* ---------- 3 · password ---------- */

/** 0 troppo corta · 1 debole · 2 buona · 3 forte (solo un aiuto visivo: il minimo vero è 6 caratteri) */
export function passwordScore(p: string) {
  if (p.length < 6) return 0;
  let s = 1;
  if (p.length >= 10) s++;
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(p)).length;
  if (kinds >= 3 && p.length >= 8) s++;
  return Math.min(3, s);
}

const STRENGTH_COLOR = ["bg-accent", "bg-accent", "bg-signal", "bg-card-audio"];

export function PasswordStep({
  password,
  show,
  onShow,
  onPassword,
  onBlur,
  error,
}: {
  password: string;
  show: boolean;
  onShow: () => void;
  onPassword: (v: string) => void;
  onBlur: () => void;
  error?: string;
}) {
  const t = useT().auth;
  const score = passwordScore(password);
  const v = useVariants();
  return (
    <motion.div variants={v.item}>
      <label htmlFor="w-password" className={LABEL}>
        {t.password}
      </label>
      <div className="relative">
        <input
          id="w-password"
          autoFocus
          type={show ? "text" : "password"}
          autoComplete="new-password"
          enterKeyHint="next"
          value={password}
          onChange={(e) => onPassword(e.target.value)}
          onBlur={onBlur}
          placeholder={t.passwordNew}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "w-password-err" : undefined}
          className={`${FIELD} pr-20`}
        />
        <button
          type="button"
          onClick={onShow}
          aria-pressed={show}
          className="absolute right-1 top-1/2 min-h-11 -translate-y-1/2 px-3 font-mono text-[11px] font-bold uppercase tracking-wide text-cream-2"
        >
          {show ? t.hide : t.show}
        </button>
      </div>
      {error && <FieldError id="w-password-err">{error}</FieldError>}

      {/* forza: 4 tacche + parola (la parola serve a chi non distingue i colori) */}
      <div className="mt-4" aria-live="polite">
        <div className="flex gap-1.5" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className={`h-2 flex-1 transition-colors duration-150 motion-reduce:transition-none ${
                password.length > 0 && i <= score ? STRENGTH_COLOR[score] : "bg-cream/15"
              }`}
            />
          ))}
        </div>
        {/* la parola sta sotto le tacche, che così occupano tutta la larghezza del campo; l'altezza fissa evita salti quando compare */}
        <span className="mt-2 block h-4 text-right font-mono text-[11px] font-bold uppercase leading-4 tracking-wide text-cream-2">
          {password.length > 0 ? t.wizard.password.strength[score] : ""}
        </span>
      </div>
    </motion.div>
  );
}

/* ---------- 4 · argomenti ---------- */
export function TopicsStep({
  value,
  onChange,
  onReady,
}: {
  value: string[];
  onChange: (v: string[]) => void;
  onReady: (r: boolean) => void;
}) {
  const v = useVariants();
  return (
    <>
      <motion.div variants={v.item}>
        <RoleSelect />
      </motion.div>
      <motion.div variants={v.item} aria-hidden="true" className="ruler my-8 w-full text-cream/25" />
      <motion.div variants={v.item}>
        <TopicChooser value={value} onChange={onChange} onReady={onReady} searchId="wizard-topic-search" />
      </motion.div>
    </>
  );
}

/* ---------- 5 · fonti ufficiali ---------- */
const FORMAT_ICON: Partial<Record<Exclude<Format, "all">, IconName>> = {
  video: "play",
  article: "article",
  podcast: "headphones",
};

/** Le fonti consigliate per le aree scelte nello step precedente: una sezione per area, nell'ordine di importanza. */
export function SourcesStep({
  sections,
  failed,
  selected,
  onToggle,
  onToggleAll,
}: {
  sections: FeaturedSection[] | null;
  failed: boolean;
  selected: Set<string>;
  onToggle: (id: string) => void;
  onToggleAll: () => void;
}) {
  const all18n = useT();
  const t = all18n.auth.wizard.sources;
  const v = useVariants();
  const [openArea, setOpenArea] = useState<string | null>(null);

  if (failed) {
    return (
      <p className="border-[3px] border-cream bg-surface p-4 text-[15px] leading-snug" role="alert">
        {t.failed}
      </p>
    );
  }
  if (!sections) {
    return (
      <div role="status" aria-label={t.loading}>
        <div className="mb-3 flex items-center gap-3">
          <Readout className="text-cream-2">{t.loading}…</Readout>
          <PixelBar cells={12} className="w-32" />
        </div>
        <ul className="flex flex-col gap-3" aria-hidden="true">
          {Array.from({ length: 6 }, (_, i) => (
            <li key={i} className="skeleton h-[72px]" />
          ))}
        </ul>
      </div>
    );
  }

  const items = sections.flatMap((x) => x.items);
  const all = items.length > 0 && items.every((o) => selected.has(o.id));

  if (items.length === 0) {
    return <p className="border-[3px] border-cream bg-surface p-4 text-[15px] leading-snug">{t.empty}</p>;
  }

  return (
    <div>
      <motion.div variants={v.item}>
        <Button variant={all ? "ghost" : "secondary"} full onClick={onToggleAll} aria-pressed={all}>
          <Icon name={all ? "x" : "check"} size={18} strokeWidth={3} />
          {all ? t.unfollowAll : t.followAll}
        </Button>
      </motion.div>

      {/* una tendina per area, tutte chiuse: le fonti compaiono solo toccando l'area (una alla volta) */}
      {sections.map(({ area, items: orgs }, idx) => {
        const open = area === openArea;
        const picked = orgs.filter((o) => selected.has(o.id)).length;
        return (
        <motion.section key={area} variants={v.item} className={idx === 0 ? "mt-6" : "mt-3"}>
          <button
            type="button"
            onClick={() => setOpenArea(open ? null : area)}
            aria-expanded={open}
            aria-controls={`sources-${area}`}
            className={`flex min-h-[64px] w-full items-center gap-3 border-[3px] border-cream px-4 py-2 text-left transition-colors duration-150 motion-reduce:transition-none ${open ? "bg-cream text-card-ink" : "bg-surface text-cream"}`}
          >
            <span className="min-w-0 flex-1">
              <span className="block font-display text-lg font-extrabold leading-tight">{all18n.topics.areas[area]}</span>
              <span className="mt-1 flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wide">
                {picked > 0 && <span className="inline-flex min-w-6 items-center justify-center bg-signal px-1.5 py-0.5 text-card-ink">{picked}</span>}
                <span className={open ? "text-card-ink/70" : "text-cream-2"}>{t.sourcesIn(orgs.length)}</span>
              </span>
            </span>
            <Icon name="back" size={18} strokeWidth={3} className={`shrink-0 transition-transform duration-150 motion-reduce:transition-none ${open ? "rotate-90" : "-rotate-90"}`} />
          </button>
          {open && (
          <motion.div
            id={`sources-${area}`}
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18 }}
            className="mt-3"
          >
          <ul className="flex flex-col gap-3">
            {orgs.map((o) => {
              const on = selected.has(o.id);
              const formats = [...new Set(o.sources.map((s) => PLATFORM_FORMAT[s.platform]))];
              return (
                <li key={o.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    aria-label={on ? t.unfollowAria(o.name) : t.followAria(o.name)}
                    onClick={() => onToggle(o.id)}
                    className={`flex min-h-[72px] w-full items-center gap-3 border-[3px] py-2 pl-4 pr-3 text-left transition-[background-color,border-color,transform] duration-150 active:scale-[0.99] motion-reduce:transition-none motion-reduce:active:scale-100 ${
                      on ? "border-cream bg-surface-2" : "border-cream/30 bg-surface"
                    }`}
                  >
                    {/* puntino da radar: acceso (giallo) se la fonte è seguita */}
                    <i
                      aria-hidden="true"
                      className={`block size-2 shrink-0 rounded-full ${on ? "bg-signal shadow-[0_0_8px_var(--color-signal)]" : "bg-cream/20"}`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-display text-lg font-extrabold leading-tight">{o.name}</span>
                      <span className="mt-1 flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wide text-cream-2">
                        {formats.map((f) => {
                          const icon = FORMAT_ICON[f];
                          return icon ? <Icon key={f} name={icon} size={14} /> : null;
                        })}
                        {t.channels(o.sources.length)}
                      </span>
                    </span>
                    <span
                      aria-hidden="true"
                      className={`inline-flex min-h-11 min-w-[104px] shrink-0 items-center justify-center gap-1.5 border-[3px] px-3 font-display text-sm font-extrabold uppercase ${
                        on ? "border-cream bg-signal text-card-ink" : "border-cream/50 text-cream"
                      }`}
                    >
                      <Icon name={on ? "check" : "plus"} size={16} strokeWidth={3} />
                      {on ? t.following : t.follow}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          </motion.div>
          )}
        </motion.section>
        );
      })}

      <p className="mt-6 text-center font-accent text-lg italic text-cream-2">{t.more}</p>
    </div>
  );
}

/* ---------- 6 · come ci hai conosciuto ---------- */

export function OptionIcon({ option, size = 26 }: { option: ReferralOption; size?: number }) {
  if ("brand" in option) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="currentColor" fillRule="evenodd" className="shrink-0">
        <path d={BRAND_PATHS[option.brand]} />
      </svg>
    );
  }
  return <Icon name={option.icon} size={size} />;
}

export function optionLabel(o: ReferralOption, generic: Record<string, string>) {
  return "brand" in o ? o.label : generic[o.generic];
}

export function ReferralStep({
  value,
  other,
  onPick,
  onOther,
}: {
  value: string | null;
  other: string;
  onPick: (id: string | null) => void;
  onOther: (v: string) => void;
}) {
  const t = useT().auth.wizard.referral;
  const v = useVariants();
  return (
    <div className="flex flex-col gap-6">
      {REFERRAL_GROUPS.map((g) => (
        <motion.section key={g} variants={v.item} aria-label={t.groups[g]}>
          <p className="mb-3 flex items-center gap-2 text-cream-2">
            <i aria-hidden="true" className="block size-2 bg-signal" />
            <Readout>{t.groups[g]}</Readout>
          </p>
          <ul className="grid grid-cols-3 gap-2">
            {REFERRAL_OPTIONS.filter((o) => o.group === g).map((o) => {
              const on = value === o.id;
              return (
                <li key={o.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => onPick(on ? null : o.id)}
                    className={`flex min-h-[88px] w-full flex-col items-center justify-center gap-2 border-[3px] px-1.5 py-2 text-center transition-[background-color,color,border-color,transform,box-shadow] duration-150 active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 ${
                      on
                        ? "border-cream bg-signal text-card-ink shadow-zine-sm"
                        : "border-cream/30 bg-surface text-cream hover:border-cream/70"
                    }`}
                  >
                    <OptionIcon option={o} />
                    <span className="font-display text-[13px] font-bold leading-tight">{optionLabel(o, t.generic)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          {g === "people" && value === "other" && (
            <div className="mt-4">
              <label htmlFor="w-other" className={LABEL}>
                {t.otherLabel}
              </label>
              <input
                id="w-other"
                autoFocus
                type="text"
                maxLength={80}
                enterKeyHint="done"
                autoComplete="off"
                value={other}
                onChange={(e) => onOther(e.target.value)}
                placeholder={t.otherPlaceholder}
                className={FIELD}
              />
            </div>
          )}
        </motion.section>
      ))}
    </div>
  );
}

/* ---------- 7 · riepilogo ---------- */
export type ReviewRow = { key: string; label: string; value: string; step: number; icon?: ReferralOption };

export function ReviewStep({ rows, onEdit }: { rows: ReviewRow[]; onEdit: (step: number) => void }) {
  const t = useT().auth.wizard.review;
  const v = useVariants();
  return (
    <dl className="flex flex-col gap-3">
      {rows.map((r) => (
        <motion.div key={r.key} variants={v.item} className="flex min-h-16 items-center gap-3 border-[3px] border-cream/30 bg-surface py-2 pl-4 pr-2">
          <div className="min-w-0 flex-1">
            <dt className="font-mono text-[11px] font-bold uppercase tracking-wide text-cream-2">{r.label}</dt>
            <dd className="mt-0.5 flex items-center gap-2 break-words font-display text-lg font-extrabold leading-tight">
              {r.icon && <OptionIcon option={r.icon} size={20} />}
              <span className="min-w-0 break-words">{r.value}</span>
            </dd>
          </div>
          <button
            type="button"
            onClick={() => onEdit(r.step)}
            aria-label={t.editAria(r.label)}
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 px-3 font-mono text-xs font-bold uppercase tracking-wide text-cream-2 transition-colors duration-150 hover:text-cream motion-reduce:transition-none"
          >
            <Icon name="pencil" size={16} /> {t.edit}
          </button>
        </motion.div>
      ))}
    </dl>
  );
}
