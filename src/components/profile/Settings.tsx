"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { signOut, useAuth } from "@/lib/auth";
import { radar, useLang, useRadar, useT } from "@/lib/store";
import { LANGUAGES } from "@/lib/languages";
import Button from "@/components/ui/Button";
import Chip from "@/components/ui/Chip";
import Icon, { type IconName } from "@/components/ui/Icon";
import PageTitle from "@/components/ui/PageTitle";
import Readout from "@/components/ui/Readout";

// l'app è già installata sulla Home? (sul server si presume di sì: il suggerimento compare solo dopo il controllo)
function useStandalone() {
  return useSyncExternalStore(
    () => () => {},
    () => window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true,
    () => true,
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6 border-[3px] border-cream bg-surface p-5 shadow-zine-sm">
      <h2 className="mb-3 flex items-center gap-2 text-accent">
        <i aria-hidden="true" className="block size-2 bg-signal" />
        <Readout>{title}</Readout>
        <span aria-hidden="true" className="ruler flex-1 text-cream-2/30" />
      </h2>
      {children}
    </section>
  );
}

function Row({ href, icon, label, value }: { href: string; icon: IconName; label: string; value: string }) {
  return (
    <Link
      href={href}
      className="-mx-2 flex min-h-12 items-center gap-3 px-2 transition-colors duration-150 active:bg-surface-2 motion-reduce:transition-none"
    >
      <Icon name={icon} size={22} className="shrink-0 text-cream-2" />
      <span className="flex-1 font-display text-base font-bold">{label}</span>
      <span className="font-mono text-xs font-bold text-cream-2">{value}</span>
      <Icon name="back" size={18} className="rotate-180 text-cream-2" />
    </Link>
  );
}

/** Impostazioni (dall'ingranaggio del profilo): account, lingua, il tuo radar, installazione, dati. */
export default function Settings() {
  const { configured, loading, user } = useAuth();
  const { topics, follows, saved } = useRadar();
  const lang = useLang();
  const all = useT();
  const t = all.profile;
  const standalone = useStandalone();
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <>
      <Link
        href="/profilo"
        className="-ml-2 mb-3 inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 font-mono text-xs font-bold uppercase tracking-wide text-cream-2 active:bg-surface-2"
      >
        <Icon name="back" size={18} /> {all.settings.back}
      </Link>
      <PageTitle eyebrow={all.settings.eyebrow} title={all.settings.title} accent={all.settings.accent} />

      <Section title={t.account}>
        {!configured ? (
          <p className="text-[15px] leading-snug text-cream-2">
            {t.accountOff}
          </p>
        ) : loading ? (
          <div className="skeleton h-12" aria-hidden="true" />
        ) : user ? (
          <>
            {typeof user.user_metadata?.full_name === "string" && user.user_metadata.full_name && (
              <p className="font-display text-xl font-extrabold leading-tight">{user.user_metadata.full_name}</p>
            )}
            <p className="font-display text-lg font-extrabold">{user.email}</p>
            <p className="mt-1 text-[15px] leading-snug text-cream-2">
              {t.accountSynced}
            </p>
            <Button variant="ghost" className="mt-4" onClick={() => signOut()}>
              <Icon name="logout" size={18} /> {t.signOut}
            </Button>
          </>
        ) : (
          <>
            <p className="text-[15px] leading-snug text-cream-2">
              {t.accountCreate}
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Button href="/registrati">{t.signUp}</Button>
              <Button href="/accedi" variant="ghost">
                {t.signIn}
              </Button>
            </div>
          </>
        )}
      </Section>

      <Section title={t.language}>
        <p className="mb-4 text-[15px] leading-snug text-cream-2">
          {t.languageText}
        </p>
        <div className="flex flex-wrap gap-3">
          {LANGUAGES.map((l) => (
            <Chip key={l.code} selected={lang === l.code} onClick={() => radar.setLang(l.code)}>
              {l.label}
            </Chip>
          ))}
        </div>
      </Section>

      <Section title={t.yourRadar}>
        <Row href="/argomenti" icon="sliders" label={t.topics} value={topics ? t.topicsValue(topics.length) : t.topicsNone} />
        <Row href="/seguiti" icon="eye" label={t.followedSources} value={String(follows.length)} />
        <Row href="/profilo?tab=saved" icon="bookmark" label={t.saved} value={String(saved.length)} />
      </Section>

      {!standalone && (
        <Section title={t.install}>
          <p className="text-[15px] leading-snug text-cream-2">
            {t.installBefore}
            <strong className="text-cream">Safari</strong>
            {t.installMid1}
            <Icon name="share" size={16} className="inline -translate-y-px" /> <strong className="text-cream">{t.installShare}</strong>
            {t.installMid2}
            <strong className="text-cream">{t.installAdd}</strong>
            {t.installAfter}
          </p>
        </Section>
      )}

      <Section title={t.data}>
        <p className="text-[15px] leading-snug text-cream-2">
          {t.dataText}
        </p>
        {confirmReset ? (
          <div className="mt-4 flex flex-wrap gap-3">
            <Button
              variant="danger"
              onClick={() => {
                radar.reset();
                setConfirmReset(false);
              }}
            >
              <Icon name="trash" size={18} /> {t.yesDelete}
            </Button>
            <Button variant="ghost" onClick={() => setConfirmReset(false)}>
              {t.cancel}
            </Button>
          </div>
        ) : (
          <Button variant="ghost" className="mt-4" onClick={() => setConfirmReset(true)}>
            <Icon name="trash" size={18} /> {t.deleteData}
          </Button>
        )}
      </Section>

      <p className="mt-8 text-center font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-cream-2">
        {t.footer}
      </p>
    </>
  );
}
