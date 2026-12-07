"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, type Variants } from "motion/react";
import { authErrorMessage, PROVIDER_NAME, signInWithProvider, useAuth, type OAuthProvider } from "@/lib/auth";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { matchFeatured, sectionsFor, type FeaturedMatch } from "@/lib/featured-sources";
import { AREAS, areasChosen } from "@/lib/topic-areas";
import type { SourceInfo } from "@/lib/feed";
import { REFERRAL_OPTIONS } from "@/lib/referral";
import { radar, useLang, useT } from "@/lib/store";
import Button from "@/components/ui/Button";
import BrandIcon from "@/components/ui/BrandIcon";
import Icon from "@/components/ui/Icon";
import { DEFAULT_TOPICS } from "@/components/topics/TopicChooser";
import { AuthHeader, CodeBackdrop, CTA_DISABLED, RadarBackdrop, ShakeError, useVariants } from "./shared";
import {
  EmailStep,
  NameStep,
  PasswordStep,
  ReferralStep,
  ReviewStep,
  SourcesStep,
  TopicsStep,
  optionLabel,
  type ReviewRow,
} from "./SignupSteps";

/*
  Registrazione a step: una domanda per schermata, con barra di avanzamento e Indietro.
  1 nome e cognome · 2 email · 3 password · 4 argomenti · 5 fonti ufficiali · 6 come ci hai conosciuto · 7 riepilogo.
  L'account si crea solo all'ultimo step, con tutto insieme: chi abbandona a metà non lascia account a metà.
  Argomenti e fonti si salvano sul dispositivo (archivio locale) e da lì si sincronizzano con l'account.
  Nome, cognome e risposta a "Come ci hai conosciuto?" stanno nei dati dell'account (user_metadata).
*/

const STEPS = ["name", "email", "password", "topics", "sources", "referral", "review"] as const;
type StepId = (typeof STEPS)[number];
const INDEX = Object.fromEntries(STEPS.map((s, i) => [s, i])) as Record<StepId, number>;
const SKIPPABLE: StepId[] = ["sources", "referral"]; // gli argomenti no: bisogna sceglierne almeno uno

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type Touched = Partial<Record<"first" | "last" | "email" | "password", boolean>>;

export default function SignupWizard() {
  const router = useRouter();
  const { configured } = useAuth();
  const lang = useLang();
  const t = useT();
  const w = t.auth.wizard;
  const v = useVariants();
  const reduce = Boolean(v.reduce);

  // altezza vera della barra in basso (cambia con la safe-area e con il testo): serve a centrare "Indietro" nello spazio libero sopra la barra
  const formRef = useRef<HTMLFormElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const form = formRef.current;
    const bar = barRef.current;
    if (!form || !bar) return;
    const sync = () => form.style.setProperty("--bar-h", `${bar.offsetHeight}px`);
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(bar);
    return () => ro.disconnect();
  });

  const [i, setI] = useState(0);
  // 0 = primo disegno: lo step iniziale solo si dissolve, senza scivolare di lato (poi 1 = avanti, -1 = indietro)
  const [dir, setDir] = useState(0);
  const step = STEPS[i];

  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [touched, setTouched] = useState<Touched>({});

  const [topics, setTopics] = useState<string[]>(() => radar.get().topics ?? DEFAULT_TOPICS);
  const [topicsReady, setTopicsReady] = useState(false);

  const [featured, setFeatured] = useState<FeaturedMatch[] | null>(null);
  const [featuredFailed, setFeaturedFailed] = useState(false);
  const [topicTree, setTopicTree] = useState<{ slug: string; parent: string | null }[] | null>(null); // serve a sapere quali aree hai scelto
  const [followed, setFollowed] = useState<Set<string>>(() => new Set());

  const [referral, setReferral] = useState<string | null>(null);
  const [other, setOther] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkMail, setCheckMail] = useState(false);
  const [welcome, setWelcome] = useState<string | null>(null);

  /* ---------- validazione ---------- */
  const firstOk = first.trim().length > 0;
  const lastOk = last.trim().length > 0;
  const emailOk = EMAIL_RE.test(email.trim());
  const passwordOk = password.length >= 6;
  const valid: Record<StepId, boolean> = {
    name: firstOk && lastOk,
    email: emailOk,
    password: passwordOk,
    topics: topicsReady && topics.length > 0,
    sources: true,
    referral: true,
    review: firstOk && lastOk && emailOk && passwordOk,
  };

  const errFirst = touched.first && !firstOk ? w.name.firstError : undefined;
  const errLast = touched.last && !lastOk ? w.name.lastError : undefined;
  const errEmail = error && step === "email" ? error : touched.email && !emailOk ? w.email.error : undefined;
  const errPassword = touched.password && !passwordOk ? w.password.error : undefined;

  /* ---------- le fonti ufficiali si caricano solo quando servono ---------- */
  const needFeatured = step === "sources" || step === "review";
  useEffect(() => {
    if (!needFeatured || featured || featuredFailed) return;
    const ctrl = new AbortController();
    // l'albero degli argomenti non è indispensabile: se manca si mostrano le fonti di tutte le aree
    fetch("/api/topics", { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { topics: { slug: string; parent: string | null }[] } | null) => d && setTopicTree(d.topics))
      .catch(() => {});
    fetch("/api/sources", { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { sources: SourceInfo[] }) => setFeatured(matchFeatured(d.sources)))
      .catch((e) => {
        if (e?.name !== "AbortError") setFeaturedFailed(true);
      });
    return () => ctrl.abort();
  }, [needFeatured, featured, featuredFailed]);

  // a ogni cambio di step si riparte dall'alto della pagina
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [i]);

  /* ---------- navigazione ---------- */
  const go = (n: number) => {
    setDir(n > i ? 1 : -1);
    setError(null);
    setI(n);
  };

  const touch = (k: keyof Touched) => setTouched((s) => ({ ...s, [k]: true }));

  const next = () => {
    if (!valid[step]) {
      // mostra gli errori dei campi di questo step
      if (step === "name") setTouched((s) => ({ ...s, first: true, last: true }));
      if (step === "email") touch("email");
      if (step === "password") touch("password");
      return;
    }
    if (step === "review") return void create();
    go(i + 1);
  };

  // al primo step "Indietro" riporta da dove si è arrivati (splash o Profilo)
  const back = () => (i > 0 ? go(i - 1) : window.history.length > 1 ? router.back() : router.replace("/"));

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!busy) next();
  };

  // Invio nella ricerca degli argomenti non deve far avanzare lo step
  const onKeyDown = (e: KeyboardEvent<HTMLFormElement>) => {
    const el = e.target as HTMLElement;
    if (e.key === "Enter" && el instanceof HTMLInputElement && el.type === "search") e.preventDefault();
  };

  /* ---------- fonti ---------- */
  // le fonti mostrate dipendono dalle aree scelte nello step precedente (senza albero: tutte le aree)
  const sections = useMemo(() => {
    if (!featured) return null;
    const chosen = topicTree ? areasChosen(topics, topicTree) : AREAS.map((a) => a.key);
    return sectionsFor(featured, chosen.length ? chosen : AREAS.map((a) => a.key));
  }, [featured, topicTree, topics]);
  const visible = useMemo(() => (sections ?? []).flatMap((x) => x.items), [sections]);
  const followedCount = visible.filter((o) => followed.has(o.id)).length; // solo quelle ancora mostrate (se cambi gli interessi, le altre non contano)

  const toggleOrg = (id: string) =>
    setFollowed((s) => {
      const n = new Set(s);
      if (!n.delete(id)) n.add(id);
      return n;
    });
  const toggleAllOrgs = () =>
    setFollowed((s) => {
      return visible.length > 0 && visible.every((o) => s.has(o.id)) ? new Set<string>() : new Set(visible.map((o) => o.id));
    });

  /* ---------- creazione dell'account ---------- */
  // salva sul dispositivo argomenti e fonti scelti (poi la sincronizzazione li porta sull'account)
  const applyChoices = () => {
    radar.setTopics(topics);
    for (const org of visible) {
      if (!followed.has(org.id)) continue;
      for (const s of org.sources) {
        if (!radar.isFollowing(s.ids[0])) radar.toggleFollow({ ids: s.ids, name: s.name, platform: s.platform });
      }
    }
  };

  const finish = (name: string) => {
    setWelcome(name);
    window.setTimeout(() => {
      window.scrollTo(0, 0);
      router.replace("/");
    }, reduce ? 900 : 2000);
  };

  const create = async () => {
    if (busy) return;
    const db = await supabaseBrowser();
    if (!db) return;
    setBusy(true);
    setError(null);
    try {
      const { data, error: err } = await db.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/`,
          data: {
            first_name: first.trim(),
            last_name: last.trim(),
            full_name: `${first.trim()} ${last.trim()}`,
            referral,
            referral_other: referral === "other" ? other.trim() || null : null,
          },
        },
      });
      // con la conferma email attiva, un indirizzo già registrato non dà errore ma restituisce un utente senza identità
      const taken = Boolean(data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0);
      if (err || taken) {
        // si torna allo step dell'email (go() azzera l'errore: va impostato dopo)
        go(INDEX.email);
        setError(taken ? t.auth.errors.alreadyRegistered : authErrorMessage(err?.message, lang));
        setTouched((s) => ({ ...s, email: true }));
        return;
      }
      applyChoices();
      if (data.session) finish(first.trim());
      else setCheckMail(true); // la conferma via email è attiva: serve il link
    } catch (e) {
      setError(authErrorMessage(e instanceof Error ? e.message : undefined, lang));
    } finally {
      setBusy(false);
    }
  };

  const social = async (provider: OAuthProvider) => {
    setError(null);
    const res = await signInWithProvider(provider);
    if (!res.ok) setError(t.auth.providerOff(PROVIDER_NAME[provider]));
  };

  /* ---------- riepilogo ---------- */
  const referralOption = REFERRAL_OPTIONS.find((o) => o.id === referral);
  const referralText = referralOption
    ? referral === "other" && other.trim()
      ? `${optionLabel(referralOption, w.referral.generic)}: ${other.trim()}`
      : optionLabel(referralOption, w.referral.generic)
    : w.review.referralNone;
  const rows: ReviewRow[] = [
    { key: "name", label: w.review.name, value: `${first.trim()} ${last.trim()}`, step: INDEX.name },
    { key: "email", label: w.review.email, value: email.trim(), step: INDEX.email },
    { key: "password", label: w.review.password, value: w.review.passwordValue, step: INDEX.password },
    { key: "topics", label: w.review.topics, value: w.review.topicsValue(topics.length), step: INDEX.topics },
    { key: "sources", label: w.review.sources, value: w.review.sourcesValue(followedCount), step: INDEX.sources },
    { key: "referral", label: w.review.referral, value: referralText, step: INDEX.referral, icon: referralOption },
  ];

  const onReady = useCallback((r: boolean) => setTopicsReady(r), []);

  const slide: Variants = {
    enter: (d: number) => ({ opacity: 0, x: reduce ? 0 : 40 * d }),
    center: { opacity: 1, x: 0, transition: { duration: 0.22, ease: [0.2, 0.8, 0.2, 1] } },
    exit: (d: number) => ({ opacity: 0, x: reduce ? 0 : -40 * d, transition: { duration: 0.12 } }),
  };

  const copy = w[step];

  /* ---------- account non attivi: niente registrazione possibile ---------- */
  if (!configured) {
    return (
      <main
        className="relative mx-auto flex min-h-dvh w-full max-w-[560px] flex-col justify-center px-4"
        style={{ paddingTop: "var(--top-pad)", paddingBottom: "calc(var(--safe-bottom) + 12px)" }}
      >
        <p className="border-[3px] border-signal bg-surface p-4 text-[15px] leading-snug" role="note">
          <strong className="font-display text-base">{t.auth.offBold}</strong>
          {t.auth.offRest}
        </p>
        <Button className="mt-5" onClick={() => router.replace("/argomenti")}>
          {t.auth.withoutAccount}
        </Button>
      </main>
    );
  }

  /* ---------- benvenuto (account creato) ---------- */
  if (welcome) {
    return (
      <main className="relative mx-auto flex min-h-dvh w-full max-w-[560px] flex-col items-center justify-center overflow-hidden px-6 text-center">
        <CodeBackdrop reduce={reduce} />
        <RadarBackdrop still={reduce} />
        <motion.div
          initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.9, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 24 }}
          className="relative"
          role="status"
        >
          <span className="mx-auto mb-4 block h-[3px] w-10 bg-accent" />
          <h1 className="font-title text-[clamp(34px,11vw,48px)] font-black leading-[1.05] tracking-tight">{w.done.title(welcome)}</h1>
          <p className="mt-3 font-accent text-xl italic text-cream-2">{w.done.text}</p>
        </motion.div>
      </main>
    );
  }

  /* ---------- controlla la posta (conferma email attiva) ---------- */
  if (checkMail) {
    return (
      <main
        className="relative mx-auto flex min-h-dvh w-full max-w-[560px] flex-col justify-center px-4"
        style={{ paddingTop: "var(--top-pad)", paddingBottom: "calc(var(--safe-bottom) + 12px)" }}
      >
        <div className="hud-corners relative border-[3px] border-cream bg-surface p-6 shadow-zine" role="status">
          <Icon name="sparkle" size={32} className="mb-3 text-signal" />
          <h2 className="font-display text-2xl font-extrabold">{t.auth.checkMailTitle}</h2>
          <p className="mt-2 text-cream-2">
            {t.auth.checkMailBefore}
            <strong className="text-cream">{email.trim()}</strong>
            {t.auth.checkMailAfter}
          </p>
          <p className="mt-3 text-cream-2">{t.auth.checkMailLater}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button onClick={() => router.replace("/")}>{t.auth.goToFeed}</Button>
            <Button href="/accedi" variant="ghost">
              {t.auth.goToSignIn}
            </Button>
          </div>
        </div>
      </main>
    );
  }

  // negli step facoltativi (fonti, "come ci hai conosciuto") senza nessuna scelta il pulsante principale dice "Salta"
  const skipping = SKIPPABLE.includes(step) && (step === "sources" ? followedCount === 0 : referral === null);
  const backButton = (
    <button
      type="button"
      onClick={back}
      className="inline-flex min-h-12 shrink-0 items-center gap-1.5 rounded-full border-2 border-cream/25 px-4 font-mono text-xs font-bold uppercase tracking-wide text-cream-2 transition-colors duration-150 hover:border-cream hover:text-cream active:scale-95 motion-reduce:transition-none"
    >
      <Icon name="back" size={18} /> {t.back}
    </button>
  );

  return (
    <form
      ref={formRef}
      onSubmit={onSubmit}
      onKeyDown={onKeyDown}
      noValidate
      className="relative mx-auto flex min-h-dvh w-full max-w-[560px] flex-col overflow-hidden px-4"
      // niente sotto la Dynamic Island né nella fascia sfocata di iOS 26: vedi --top-pad in tokens.css
      style={{ paddingTop: "var(--top-pad)" }}
    >
      <CodeBackdrop reduce={reduce} />
      {i < INDEX.topics || step === "review" ? <RadarBackdrop still={reduce} /> : null}

      {/* niente initial={false}: sul primo step bloccherebbe l'entrata a cascata e l'onda sul titolo di tutti i figli */}
      <AnimatePresence mode="wait" custom={dir}>
        <motion.section
          key={step}
          custom={dir}
          variants={slide}
          initial="enter"
          animate="center"
          exit="exit"
          // sotto il contenuto c'è esattamente l'altezza della barra fissa: "Indietro" si centra nello spazio che resta
          className="relative flex flex-1 flex-col pt-2"
          // negli altri step in più c'è 24px di respiro: scorrendo in fondo Indietro non resta attaccato alla barra
          style={{ paddingBottom: step === "name" ? "var(--bar-h, 160px)" : "calc(var(--bar-h, 136px) + 24px)" }}
        >
          {/* stessa regia del login: ogni step rimonta, quindi testata e blocchi rientrano a cascata */}
          <motion.div initial="hidden" animate="show" variants={v.group} className="flex flex-1 flex-col">
          <AuthHeader className="mb-4" eyebrow={copy.eyebrow} title={copy.title} accent={copy.accent} sticker={copy.sticker} />

          {step === "name" && (
            <>
              <NameStep
                first={first}
                last={last}
                onFirst={setFirst}
                onLast={setLast}
                onBlur={touch}
                firstError={errFirst}
                lastError={errLast}
              />
              <motion.div
                variants={v.item}
                className="my-3 flex items-center gap-3 font-mono text-[11px] font-bold uppercase tracking-wide text-cream-2"
              >
                <span className="ruler flex-1 text-cream/25" /> {t.auth.or} <span className="ruler flex-1 text-cream/25" />
              </motion.div>
              <div className="flex flex-col gap-3">
                <motion.div variants={v.item}>
                  <Button variant="secondary" full onClick={() => social("google")}>
                    <BrandIcon name="google" />
                    {t.splash.withGoogle}
                  </Button>
                </motion.div>
                <motion.div variants={v.item}>
                  <Button variant="secondary" full onClick={() => social("github")}>
                    <BrandIcon name="github" />
                    {t.splash.withGithub}
                  </Button>
                </motion.div>
              </div>
              {error && step === "name" && <ShakeError>{error}</ShakeError>}
              <motion.p variants={v.item} className="mt-4 text-center text-[15px] text-cream-2">
                {t.auth.signup.switchText}{" "}
                <Link href="/accedi" className="font-bold text-cream underline decoration-signal decoration-2 underline-offset-4">
                  {t.auth.signup.switchLink}
                </Link>
              </motion.p>
            </>
          )}

          {step === "email" && (
            <EmailStep email={email} onEmail={setEmail} onBlur={() => touch("email")} error={errEmail} />
          )}

          {step === "password" && (
            <PasswordStep
              password={password}
              show={show}
              onShow={() => setShow((s) => !s)}
              onPassword={setPassword}
              onBlur={() => touch("password")}
              error={errPassword}
            />
          )}

          {step === "topics" && <TopicsStep value={topics} onChange={setTopics} onReady={onReady} />}

          {step === "sources" && (
            <SourcesStep
              sections={sections}
              failed={featuredFailed}
              selected={followed}
              onToggle={toggleOrg}
              onToggleAll={toggleAllOrgs}
            />
          )}

          {step === "referral" && <ReferralStep value={referral} other={other} onPick={setReferral} onOther={setOther} />}

          {step === "review" && (
            <>
              <ReviewStep rows={rows} onEdit={go} />
              {error && <ShakeError>{error}</ShakeError>}
            </>
          )}

          {/* primo step (contenuto lungo, poi spazio vuoto fino alla barra): Indietro si centra nello spazio libero.
              Negli altri step sta subito sotto il contenuto, con lo stesso respiro (24px) degli altri blocchi. */}
          <motion.div
            variants={v.item}
            className={step === "name" ? "flex min-h-16 flex-1 items-center justify-center" : "mt-6 flex justify-center"}
          >
            {backButton}
          </motion.div>
          </motion.div>
        </motion.section>
      </AnimatePresence>

      {/* barra in basso, compatta: avanzamento sul bordo · una riga di testo · una riga di pulsanti */}
      <div
        ref={barRef}
        className="fixed inset-x-0 bottom-0 z-30 border-t-[3px] border-cream bg-bg"
        // almeno 16px sotto i pulsanti anche dove non c'è safe-area (anteprima, browser): gli angoli tondi dello schermo non devono tagliarli
        style={{ paddingBottom: "calc(max(var(--safe-bottom), 16px) + 8px)" }}
      >
        <div className="mx-auto max-w-[560px] px-5 pt-3">
          {/* centrato e simmetrico: "Step X di N" (con lo stato, se c'è) con due filetti ai lati, sopra la striscia gialla */}
          <div className="flex items-center justify-center gap-3">
            <span aria-hidden="true" className="ruler w-10 shrink-0 text-cream-2/50" />
            <p className="min-w-0 truncate text-center font-mono text-xs font-bold uppercase tracking-[0.14em] text-cream-2" aria-live="polite">
              {w.stepOf(i + 1, STEPS.length)}
            </p>
            <span aria-hidden="true" className="ruler w-10 shrink-0 text-cream-2/50" />
          </div>
          <div
            role="progressbar"
            aria-label={w.progressAria}
            aria-valuemin={1}
            aria-valuemax={STEPS.length}
            aria-valuenow={i + 1}
            aria-valuetext={w.stepOf(i + 1, STEPS.length)}
            className="mt-2.5 flex gap-[3px]"
          >
            {STEPS.map((s, n) => (
              <span
                key={s}
                aria-hidden="true"
                className={`h-1.5 flex-1 transition-colors duration-200 motion-reduce:transition-none ${n <= i ? "bg-signal" : "bg-cream/20"}`}
              />
            ))}
          </div>

          {/* il pulsante principale (come negli step precedenti) */}
          <div className="mt-3 pr-1">
            <Button type="submit" full className={CTA_DISABLED} disabled={busy || !valid[step]}>
              {step === "review" ? (busy ? w.creating : w.create) : skipping ? w.skip : w.next}
              {!busy && <Icon name={step === "review" ? "check" : "back"} size={18} strokeWidth={3} className={step === "review" ? "" : "rotate-180"} />}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}
