"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { authErrorMessage, PROVIDER_NAME, signInWithProvider, useAuth, type OAuthProvider } from "@/lib/auth";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { useLang, useRadar, useT } from "@/lib/store";
import Button from "@/components/ui/Button";
import Icon from "@/components/ui/Icon";
import BrandIcon from "@/components/ui/BrandIcon";
import { AuthHeader, CodeBackdrop, CTA_DISABLED, FIELD, LABEL, RadarBackdrop, useVariants } from "./shared";

type Mode = "login" | "signup";

// da una pagina si passa all'altra (i testi stanno in lib/i18n.ts)
const SWITCH_HREF = { login: "/registrati", signup: "/accedi" } as const;

/** Modulo di accesso (email e password, più Google e GitHub). La registrazione è a step: vedi SignupWizard. */
export default function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const { configured } = useAuth();
  const { topics } = useRadar();
  const lang = useLang();
  const t = useT();
  const c = { ...t.auth[mode], switchHref: SWITCH_HREF[mode] };
  const v = useVariants();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkMail, setCheckMail] = useState(false);

  // chi ha già scelto gli argomenti torna al feed, gli altri vanno a sceglierli
  const after = () => router.replace(topics === null && mode === "signup" ? "/argomenti" : "/");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const db = await supabaseBrowser();
    if (!db) return;
    setBusy(true);
    setError(null);
    try {
      if (mode === "login") {
        const { error } = await db.auth.signInWithPassword({ email: email.trim(), password });
        if (error) setError(authErrorMessage(error.message, lang));
        else after();
      } else {
        const { data, error } = await db.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: `${window.location.origin}/` },
        });
        if (error) setError(authErrorMessage(error.message, lang));
        else if (data.session) after();
        else setCheckMail(true); // la conferma via email è attiva: serve il link
      }
    } catch (err) {
      setError(authErrorMessage(err instanceof Error ? err.message : undefined, lang));
    } finally {
      setBusy(false);
    }
  };

  const social = async (provider: OAuthProvider) => {
    setError(null);
    const res = await signInWithProvider(provider);
    if (!res.ok) setError(t.auth.providerOff(PROVIDER_NAME[provider]));
  };

  return (
    <motion.main
      initial="hidden"
      animate="show"
      variants={v.group}
      className="relative mx-auto flex min-h-dvh w-full max-w-[480px] flex-col overflow-hidden px-4"
      style={{ paddingTop: "calc(var(--safe-top) + 12px)", paddingBottom: "calc(var(--safe-bottom) + 12px)" }}
    >
      <CodeBackdrop reduce={Boolean(v.reduce)} />
      <RadarBackdrop still={Boolean(v.reduce)} />

      {/* tre spazi elastici uguali: titolo, modulo e piede si dividono l'altezza della pagina */}
      <div aria-hidden className="min-h-4 flex-1" />

      <AuthHeader eyebrow={c.eyebrow} title={c.title} accent={c.accent} sticker={c.sticker} />

      <div aria-hidden className="min-h-6 flex-1" />

      {checkMail ? (
        <motion.div
          initial={v.reduce ? { opacity: 0 } : { opacity: 0, scale: 0.9, rotate: -2 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 320, damping: 22 }}
          className="hud-corners relative border-[3px] border-cream bg-surface p-6 shadow-zine"
          role="status"
        >
          <Icon name="sparkle" size={32} className="mb-3 text-signal" />
          <h2 className="font-display text-2xl font-extrabold">{t.auth.checkMailTitle}</h2>
          <p className="mt-2 text-cream-2">
            {t.auth.checkMailBefore}
            <strong className="text-cream">{email}</strong>
            {t.auth.checkMailAfter}
          </p>
          <Button href="/accedi" className="mt-5" variant="ghost">
            {t.auth.goToSignIn}
          </Button>
        </motion.div>
      ) : (
        <motion.div variants={v.group} className="flex flex-col">
          {!configured && (
            <motion.p variants={v.item} className="mb-5 border-[3px] border-signal bg-surface p-4 text-[15px] leading-snug" role="note">
              <strong className="font-display text-base">{t.auth.offBold}</strong>
              {t.auth.offRest}
            </motion.p>
          )}

          <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
            <motion.div variants={v.item}>
              <label htmlFor="email" className={LABEL}>
                {t.auth.email}
              </label>
              <input
                id="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.auth.emailPlaceholder}
                disabled={!configured}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "auth-error" : undefined}
                className={FIELD}
              />
            </motion.div>

            <motion.div variants={v.item}>
              <label htmlFor="password" className={LABEL}>
                {t.auth.password}
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={show ? "text" : "password"}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === "signup" ? t.auth.passwordNew : t.auth.passwordCurrent}
                  disabled={!configured}
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? "auth-error" : undefined}
                  className={`${FIELD} pr-20`}
                />
                <button
                  type="button"
                  onClick={() => setShow((s) => !s)}
                  aria-pressed={show}
                  className="absolute right-1 top-1/2 min-h-11 -translate-y-1/2 px-3 font-mono text-[11px] font-bold uppercase tracking-wide text-cream-2"
                >
                  {show ? t.auth.hide : t.auth.show}
                </button>
              </div>
            </motion.div>

            {error && (
              // l'errore "scuote la testa": si capisce subito che qualcosa non va
              <motion.p
                key={error}
                id="auth-error"
                role="alert"
                initial={{ opacity: 0 }}
                animate={v.reduce ? { opacity: 1 } : { opacity: 1, x: [0, -8, 8, -5, 5, 0] }}
                transition={{ duration: 0.4 }}
                className="flex items-start gap-2 text-[15px] font-semibold text-accent"
              >
                <Icon name="x" size={18} strokeWidth={3} className="mt-0.5 shrink-0" />
                {error}
              </motion.p>
            )}

            <motion.div variants={v.item} className="mt-1">
              <Button type="submit" full className={CTA_DISABLED} disabled={!configured || busy || !email || password.length < 6}>
                {busy ? t.auth.busy : c.cta}
                {!busy && <Icon name="back" size={18} strokeWidth={3} className="rotate-180" />}
              </Button>
            </motion.div>
          </form>

          <motion.div
            variants={v.item}
            className="my-5 flex items-center gap-3 font-mono text-[11px] font-bold uppercase tracking-wide text-cream-2"
          >
            <span className="ruler flex-1 text-cream/25" /> {t.auth.or} <span className="ruler flex-1 text-cream/25" />
          </motion.div>

          <div className="flex flex-col gap-3">
            <motion.div variants={v.item}>
              <Button variant="secondary" full onClick={() => social("google")} disabled={!configured}>
                <BrandIcon name="google" />
                {t.splash.withGoogle}
              </Button>
            </motion.div>
            <motion.div variants={v.item}>
              <Button variant="secondary" full onClick={() => social("github")} disabled={!configured}>
                <BrandIcon name="github" />
                {t.splash.withGithub}
              </Button>
            </motion.div>
            <motion.div variants={v.item}>
              <Button variant="ghost" full onClick={() => router.replace(topics === null ? "/argomenti" : "/")}>
                {t.auth.withoutAccount}
              </Button>
            </motion.div>
          </div>
        </motion.div>
      )}

      <div aria-hidden className="min-h-6 flex-1" />

      {/* piede: cambio modulo e Indietro, in fondo alla pagina */}
      <motion.footer variants={v.item} className="flex flex-col items-center gap-3">
        {!checkMail && (
          <p className="text-center text-[15px] text-cream-2">
            {c.switchText}{" "}
            <Link href={c.switchHref} className="font-bold text-cream underline decoration-signal decoration-2 underline-offset-4">
              {c.switchLink}
            </Link>
          </p>
        )}
        {/* torna alla schermata iniziale già sui pulsanti di accesso (lo decide AppBoot), senza ricaricare l'app */}
        <Link
          href="/"
          replace
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full border-2 border-cream/25 px-4 font-mono text-xs font-bold uppercase tracking-wide text-cream-2 transition-colors duration-150 hover:border-cream hover:text-cream active:scale-95 motion-reduce:transition-none"
        >
          <Icon name="back" size={18} /> {t.back}
        </Link>
      </motion.footer>
    </motion.main>
  );
}
