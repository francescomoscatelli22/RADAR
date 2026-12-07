"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { shownText } from "@/lib/feed";
import { useAuth } from "@/lib/auth";
import { useLang, useRadar, useT } from "@/lib/store";
import { fetchActivity, fetchCounts, useActivityVersion, type Activity, type Counts } from "@/lib/social";
import { openSignal } from "@/lib/sheet";
import type { Role } from "@/lib/roles";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import Icon from "@/components/ui/Icon";
import PixelBar from "@/components/ui/PixelBar";
import FeedCard, { TimeAgo } from "@/components/feed/FeedCard";
import { Avatar } from "@/components/signal/SignalSheet";

/*
  Il profilo, come in un social: chi sei, i numeri della tua attività e quattro schede
  (Ricondivisi, Commenti, Mi piace, Salvati). Le impostazioni stanno dietro l'ingranaggio.
  Senza account si vedono solo i Salvati (stanno sul dispositivo) e l'invito a registrarsi.
*/

type Tab = "reposts" | "comments" | "likes" | "saved";
const TABS: Tab[] = ["reposts", "comments", "likes", "saved"];
const isTab = (v: string | null): v is Tab => TABS.includes(v as Tab);

export default function Profile() {
  const { configured, loading, user } = useAuth();
  const { saved, topics, role } = useRadar();
  const all = useT();
  const t = all.me;
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const asked = params.get("tab");
  const tab: Tab = isTab(asked) ? asked : user || loading ? "reposts" : "saved";
  const version = useActivityVersion();
  const [counts, setCounts] = useState<Counts | null>(null);

  // la scheda scelta sta nell'indirizzo: tornando indietro (o ricaricando) resta quella
  const choose = (next: Tab) => router.replace(`${pathname}?tab=${next}`, { scroll: false });

  useEffect(() => {
    if (!user) return;
    let live = true;
    void fetchCounts().then((r) => live && typeof r === "object" && setCounts(r));
    return () => {
      live = false;
    };
  }, [user, version]);

  const name = user
    ? String(user.user_metadata?.full_name || user.user_metadata?.name || (user.email ?? "").split("@")[0])
    : t.guest;
  const number = (k: Tab) => (k === "saved" ? saved.length : user ? (counts?.[k] ?? 0) : 0);

  return (
    <>
      {/* intestazione: avatar, nome, ruolo, interessi e impostazioni */}
      <section className="flex items-start gap-4">
        <Avatar name={user ? name : "?"} size={72} />
        <div className="min-w-0 flex-1 pt-1">
          <h1 className="truncate font-title text-[28px] font-black leading-none tracking-tight">{loading ? "…" : name}</h1>
          {user?.email && <p className="mt-1 truncate font-mono text-xs font-bold text-cream-2">{user.email}</p>}
          {role && (
            <p className="mt-1 font-accent text-lg italic leading-tight text-cream-2">{all.topics.roles[role as Role] ?? role}</p>
          )}
        </div>
        <Link
          href="/profilo/impostazioni"
          aria-label={t.settings}
          transitionTypes={["nav-forward"]}
          className="-mr-2 grid size-11 shrink-0 place-items-center rounded-full text-cream-2 active:bg-surface-2"
        >
          <Icon name="settings" size={24} />
        </Link>
      </section>

      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          href="/argomenti"
          className="inline-flex min-h-11 items-center gap-1.5 border-[3px] border-cream bg-surface px-3 font-mono text-[11px] font-bold uppercase tracking-wide shadow-zine-sm active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
        >
          <Icon name="sliders" size={16} /> {t.editInterests} · {topics?.length ?? 0}
        </Link>
        <Link
          href="/profilo/impostazioni"
          className="inline-flex min-h-11 items-center gap-1.5 border-[3px] border-cream/40 px-3 font-mono text-[11px] font-bold uppercase tracking-wide text-cream-2 active:bg-surface-2"
        >
          <Icon name="settings" size={16} /> {t.settings}
        </Link>
      </div>

      {!user && !loading && (
        <div className="mt-5 border-[3px] border-signal bg-surface p-4">
          <p className="text-[15px] leading-snug text-cream-2">{t.guestText}</p>
          {configured && (
            <div className="mt-4 flex flex-wrap gap-3">
              <Button href="/registrati">{t.signUp}</Button>
              <Button href="/accedi" variant="ghost">
                {t.signIn}
              </Button>
            </div>
          )}
        </div>
      )}

      {/* schede, con i numeri: restano in alto mentre scorri */}
      <div
        role="tablist"
        aria-label={all.nav.tabs.profile}
        className="sticky z-20 -mx-4 mt-6 grid grid-cols-4 border-y-[3px] border-cream bg-bg"
        style={{ top: "calc(var(--safe-top) + 56px)" }}
      >
        {TABS.map((k) => (
          <button
            key={k}
            role="tab"
            type="button"
            aria-selected={tab === k}
            onClick={() => choose(k)}
            className={`flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 transition-colors duration-150 motion-reduce:transition-none ${
              tab === k ? "bg-signal text-card-ink" : "text-cream active:bg-surface-2"
            }`}
          >
            <span className="font-display text-lg font-extrabold leading-none">{number(k)}</span>
            <span className="font-mono text-[10px] font-bold uppercase tracking-wide">{t.tabs[k]}</span>
          </button>
        ))}
      </div>

      <div className="mt-5" role="tabpanel">
        {tab === "saved" ? (
          <SavedList />
        ) : !user ? (
          !loading && (
            <EmptyState label={t.tabs[tab]} title={t.needAccount} text={t.guestText}>
              {configured && (
                <Button href="/accedi" className="mt-5">
                  {t.signIn}
                </Button>
              )}
            </EmptyState>
          )
        ) : (
          <ActivityList key={`${tab}-${user.id}`} tab={tab} version={version} />
        )}
      </div>
    </>
  );
}

function SavedList() {
  const { ready, saved } = useRadar();
  const t = useT().me;
  if (!ready) return null;
  if (!saved.length)
    return (
      <EmptyState label={t.tabs.saved} title={t.tabs.saved} text={t.empty.saved}>
        <Button href="/" className="mt-5">
          {t.toSignals}
        </Button>
      </EmptyState>
    );
  return (
    <ul className="flex flex-col gap-5">
      {saved.map((item, i) => (
        <li key={item.id}>
          <FeedCard item={item} index={i} />
        </li>
      ))}
    </ul>
  );
}

type State = { list: Activity[]; next: string | null; status: "loading" | "ready" | "error" | "off" };

function ActivityList({ tab, version }: { tab: "reposts" | "comments" | "likes"; version: number }) {
  const lang = useLang();
  const all = useT();
  const t = all.me;
  const [state, setState] = useState<State>({ list: [], next: null, status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [more, setMore] = useState(false);

  // si ricarica quando metti o togli un mi piace / commento / ricondivisione (version)
  useEffect(() => {
    let live = true;
    void fetchActivity(tab, lang, null).then((r) => {
      if (!live) return;
      if (typeof r === "object") setState({ list: r.list, next: r.next, status: "ready" });
      else setState((s) => ({ ...s, status: r === "off" ? "off" : "error" }));
    });
    return () => {
      live = false;
    };
  }, [tab, lang, version, attempt]);

  const loadMore = async () => {
    if (!state.next || more) return;
    setMore(true);
    const r = await fetchActivity(tab, lang, state.next);
    setMore(false);
    if (typeof r === "object") setState((s) => ({ ...s, list: [...s.list, ...r.list], next: r.next }));
  };

  if (state.status === "loading") return <PixelBar cells={14} className="w-36" />;
  if (state.status === "off") return <p className="font-accent text-xl italic text-cream-2">{t.off}</p>;
  if (state.status === "error")
    return (
      <div className="text-center">
        <p className="font-accent text-xl italic text-cream-2">{t.failed}</p>
        <Button variant="ghost" className="mt-4" onClick={() => setAttempt((a) => a + 1)}>
          <Icon name="refresh" size={18} /> {t.retry}
        </Button>
      </div>
    );
  if (!state.list.length)
    return (
      <EmptyState label={t.tabs[tab]} title={t.tabs[tab]} text={t.empty[tab]}>
        <Button href="/" className="mt-5">
          {t.toSignals}
        </Button>
      </EmptyState>
    );

  return (
    <>
      <ul className="flex flex-col gap-5">
        {state.list.map((a, i) =>
          a.comment ? (
            <li key={a.comment.id}>
              <CommentEntry activity={a} />
            </li>
          ) : (
            <li key={`${a.item.id}-${a.at}`}>
              <FeedCard item={a.item} index={i} />
            </li>
          ),
        )}
      </ul>
      {state.next && (
        <div className="flex justify-center py-8">
          {more ? (
            <PixelBar cells={14} className="w-36" />
          ) : (
            <Button variant="ghost" onClick={loadMore}>
              {t.loadMore}
            </Button>
          )}
        </div>
      )}
    </>
  );
}

/** Un tuo commento: il testo, quando, e il segnale commentato (toccandolo si apre il pop-up). */
function CommentEntry({ activity }: { activity: Activity }) {
  const lang = useLang();
  const all = useT();
  const { title } = shownText(activity.item, lang);
  return (
    <article className="border-[3px] border-cream/30 bg-surface p-4">
      <p className="font-mono text-[11px] font-bold uppercase tracking-wide text-cream-2">
        <TimeAgo iso={activity.at} />
      </p>
      <p className="mt-1 whitespace-pre-line break-words text-base leading-snug text-cream">{activity.comment?.body}</p>
      <button
        type="button"
        onClick={() => openSignal(activity.item, "comments")}
        aria-haspopup="dialog"
        className="mt-3 flex w-full items-center gap-3 border-l-[3px] border-signal bg-bg px-3 py-2 text-left active:bg-surface-2"
      >
        <span className="min-w-0 flex-1">
          <span className="block font-mono text-[10px] font-bold uppercase tracking-wide text-cream-2">
            {all.me.commentedOn} · {activity.item.source.name}
          </span>
          <span className="line-clamp-2 font-display text-[15px] font-extrabold leading-tight text-cream">{title}</span>
        </span>
        <Icon name="back" size={16} className="shrink-0 rotate-180 text-cream-2" />
      </button>
    </article>
  );
}
