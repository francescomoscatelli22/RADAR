"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PLATFORM_FORMAT, prettyDuration, shownText, type FeedItem, type TopicNode } from "@/lib/feed";
import { LOCALE } from "@/lib/languages";
import { topicLabel } from "@/lib/topic-labels";
import { useAuth } from "@/lib/auth";
import { useLang, useT } from "@/lib/store";
import { closeSignal, dropSignal, useOpenSignal, useSocialFeedback } from "@/lib/sheet";
import { deleteComment, fetchComments, postComment, resetSocial, useStats, type Comment } from "@/lib/social";
import { toast } from "@/lib/toast";
import Icon from "@/components/ui/Icon";
import PixelBar from "@/components/ui/PixelBar";
import Readout from "@/components/ui/Readout";
import { FORMAT_STYLE, FollowPill, Thumb, TimeAgo, displayTitle } from "@/components/feed/FeedCard";
import SocialBar from "@/components/feed/SocialBar";

/*
  Il pop-up di un segnale: tutto il testo che abbiamo, gli argomenti, il pulsante per verificarlo sulla fonte
  (e cercarlo altrove), le azioni social e i commenti. Sale dal basso sopra la pagina; si chiude con "Indietro",
  toccando fuori, con Esc o col gesto indietro dell'iPhone, e il feed resta esattamente dov'era.
  Montato una volta sola nel layout dell'app (vedi src/app/(app)/layout.tsx).
*/

const MAX_COMMENT = 500;

// nomi degli argomenti (in italiano nel database): si chiedono una volta sola
let topicNames: Promise<Map<string, string>> | null = null;
function loadTopicNames() {
  topicNames ??= fetch("/api/topics")
    .then((r) => r.json() as Promise<{ topics: TopicNode[] }>)
    .then((d) => new Map(d.topics.map((t) => [t.slug, t.label])))
    .catch(() => {
      topicNames = null;
      return new Map<string, string>();
    });
  return topicNames;
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "R") + (parts[1]?.[0] ?? "")).toUpperCase();
}

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="grid shrink-0 place-items-center rounded-full border-2 border-cream bg-signal font-display font-extrabold text-card-ink"
      style={{ width: size, height: size, fontSize: size * 0.38 }}
    >
      {initials(name)}
    </span>
  );
}

export default function SignalSheet() {
  const open = useOpenSignal();
  const pathname = usePathname();
  const { user } = useAuth();

  // il gesto "indietro" toglie il passo ?s= dalla cronologia: il pop-up si chiude
  useEffect(() => {
    const onPop = () => dropSignal();
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  // cambiando pagina (es. "Accedi" dal pop-up) il pop-up non deve restare sopra
  useEffect(() => dropSignal(), [pathname]);
  // con un altro account i "mi piace" tuoi sono altri
  useEffect(() => resetSocial(), [user?.id]);

  if (!open) return null;
  return <Sheet key={open.item.id} item={open.item} focus={open.focus} />;
}

function Sheet({ item, focus }: { item: FeedItem; focus: "top" | "comments" }) {
  const lang = useLang();
  const m = useT();
  const t = m.sheet;
  const back = useRef<HTMLButtonElement>(null);
  const commentsRef = useRef<HTMLElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const [names, setNames] = useState<Map<string, string> | null>(null);

  const shown = shownText(item, lang);
  const format = PLATFORM_FORMAT[item.platform];
  const fmt = FORMAT_STYLE[format];
  const title = displayTitle(item, shown.title);
  const duration = item.platform === "podcast" ? prettyDuration(item.meta.duration) : null;
  const published = new Date(item.publishedAt).toLocaleString(LOCALE[lang], { dateStyle: "long", timeStyle: "short" });
  const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(item.title)}`;

  // pagina sotto ferma, Esc per chiudere, attenzione sul pulsante "Indietro" (o sui commenti)
  useEffect(() => {
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeSignal();
    window.addEventListener("keydown", onKey);
    if (focus === "comments") {
      commentsRef.current?.scrollIntoView({ block: "start" });
      input.current?.focus({ preventScroll: true });
    } else back.current?.focus({ preventScroll: true });
    return () => {
      root.style.overflow = before;
      window.removeEventListener("keydown", onKey);
    };
  }, [focus]);

  useEffect(() => {
    let live = true;
    void loadTopicNames().then((n) => live && setNames(n));
    return () => {
      live = false;
    };
  }, []);

  const topics = item.topics.filter((s) => s !== "ai").slice(0, 8);

  return (
    <div className="fixed inset-0 z-50" role="presentation">
      <div className="sheet-dim absolute inset-0 bg-black/70" onClick={closeSignal} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="signal-title"
        className="sheet-up absolute inset-x-0 bottom-0 mx-auto flex max-w-[640px] flex-col border-x-[3px] border-t-[3px] border-cream bg-bg"
        style={{ top: "calc(var(--safe-top) + 16px)" }}
      >
        {/* barra in alto: Indietro (torna al feed) */}
        <div className="flex h-14 shrink-0 items-center justify-between border-b-[3px] border-cream/20 px-2">
          <button
            ref={back}
            type="button"
            onClick={closeSignal}
            className="inline-flex h-11 items-center gap-1.5 rounded-full px-3 font-mono text-xs font-bold uppercase tracking-wide text-cream active:bg-surface-2"
          >
            <Icon name="back" size={18} strokeWidth={2.5} /> {t.back}
          </button>
          <span aria-hidden="true" className="mx-auto h-1.5 w-12 rounded-full bg-cream/25" />
          <span className="w-[88px] text-right font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-cream-2">{t.label}</span>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain">
          {/* il segnale, nel colore del suo formato */}
          <article className={`${fmt.bg} border-b-[3px] border-card-ink text-card-ink`}>
            <header className="flex items-center gap-2 px-5 pb-2 pt-4">
              <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-card-ink text-cream">
                <Icon name={fmt.icon} size={15} strokeWidth={2.5} filled={item.platform === "youtube"} />
              </span>
              <p className="min-w-0 flex-1 truncate font-mono text-xs font-bold uppercase tracking-wide">
                {item.source.name}
                <span className="font-medium opacity-70">
                  {" · "}
                  <TimeAgo iso={item.publishedAt} />
                </span>
              </p>
              <FollowPill item={item} tone="card" />
            </header>

            {item.image && (
              <div className={`mx-5 mt-2 overflow-hidden border-[3px] border-card-ink bg-card-ink ${item.platform === "youtube" ? "aspect-video" : "max-h-64"}`}>
                <Thumb src={item.image} width={640} className="size-full object-cover" />
              </div>
            )}

            <div className="px-5 pb-5 pt-4">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="bg-card-ink px-2 py-1 font-mono text-[11px] font-bold uppercase leading-none tracking-[0.12em] text-cream">
                  {m.formatOne[format]}
                </span>
                {duration && <span className="font-mono text-[11px] font-bold">{duration}</span>}
                {item.platform === "hn" && item.meta.points !== undefined && (
                  <span className="font-mono text-[11px] font-bold">▲ {t.points(item.meta.points)}</span>
                )}
                {shown.translated && <span className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] opacity-70">· {m.translated}</span>}
              </div>
              <h2 id="signal-title" className="font-display text-[26px] font-extrabold leading-[1.1] tracking-tight [text-wrap:balance]">
                {title}
              </h2>
              <p className="mt-2 font-mono text-[11px] font-bold uppercase tracking-wide opacity-70">{published}</p>

              {item.platform !== "hn" && shown.summary && (
                <p className="mt-4 whitespace-pre-line font-reading text-[17px] leading-relaxed">{shown.summary}</p>
              )}
              {item.platform === "hn" && (
                <p className="mt-4 font-mono text-xs font-bold">
                  {item.meta.comments !== undefined && m.card.comments(item.meta.comments)}
                  {item.meta.discussionUrl && (
                    <>
                      {" · "}
                      <a href={item.meta.discussionUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                        {m.card.openDiscussion}
                      </a>
                    </>
                  )}
                </p>
              )}
              {item.platform !== "hn" && <p className="mt-3 font-accent text-base italic opacity-75">{t.previewNote}</p>}

              {/* verifica: la pagina originale, oppure cercare lo stesso fatto altrove */}
              <div className="mt-5 flex flex-col gap-3">
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-12 items-center justify-center gap-2 border-[3px] border-card-ink bg-card-ink px-5 font-display text-base font-extrabold uppercase tracking-wide text-cream shadow-[4px_4px_0_var(--color-cream)] transition-[transform,box-shadow] duration-100 active:translate-x-1 active:translate-y-1 active:shadow-none"
                >
                  {t.verify} <Icon name="external" size={18} strokeWidth={2.5} />
                  <span className="sr-only">{m.card.newTab}</span>
                </a>
                <a
                  href={searchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-12 items-center justify-center gap-2 border-[3px] border-card-ink px-5 font-display text-sm font-extrabold uppercase tracking-wide active:bg-card-ink/10"
                >
                  <Icon name="search" size={18} strokeWidth={2.5} /> {t.search}
                  <span className="sr-only">{m.card.newTab}</span>
                </a>
              </div>
            </div>
          </article>

          <div className="border-b-[3px] border-cream/20 px-3 py-1">
            <SocialBar
              item={item}
              tone="sheet"
              onComment={() => {
                commentsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                input.current?.focus({ preventScroll: true });
              }}
            />
          </div>

          {topics.length > 0 && (
            <section className="border-b-[3px] border-cream/20 px-5 py-4">
              <h3 className="mb-3">
                <Readout className="text-accent">{t.topics}</Readout>
              </h3>
              <ul className="flex flex-wrap gap-2">
                {topics.map((s) => (
                  <li key={s} className="rounded-full border-2 border-cream/40 px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wide text-cream-2">
                    {topicLabel(s, names?.get(s) ?? s.replace(/-/g, " "), lang)}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <Comments item={item} sectionRef={commentsRef} inputRef={input} />
        </div>
      </div>
    </div>
  );
}

function Comments({
  item,
  sectionRef,
  inputRef,
}: {
  item: FeedItem;
  sectionRef: React.RefObject<HTMLElement | null>;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
}) {
  const m = useT();
  const t = m.sheet;
  const { user, configured } = useAuth();
  const stats = useStats(item.id);
  const feedback = useSocialFeedback();
  const [list, setList] = useState<Comment[] | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error" | "off">("loading");
  const [attempt, setAttempt] = useState(0);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    void fetchComments(item.id).then((r) => {
      if (!live) return;
      if (Array.isArray(r)) {
        setList(r);
        setStatus("ready");
      } else setStatus(r === "off" ? "off" : "error");
    });
    return () => {
      live = false;
    };
  }, [item.id, attempt, user?.id]);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    const r = await postComment(item.id, body);
    setSending(false);
    if (typeof r === "string") return feedback(r, "comment");
    setList((l) => [...(l ?? []), r]);
    setText("");
    requestAnimationFrame(() => end.current?.scrollIntoView({ behavior: "smooth", block: "end" }));
  };

  const remove = async (c: Comment) => {
    const r = await deleteComment(item.id, c.id);
    if (r !== "ok") return feedback(r, "comment");
    setList((l) => (l ?? []).filter((x) => x.id !== c.id));
    toast(t.deleted);
  };

  const count = stats?.comments ?? list?.length ?? 0;

  return (
    <section ref={sectionRef} className="scroll-mt-2 px-5 pb-6 pt-4" aria-labelledby="comments-title">
      <h3 id="comments-title" className="mb-4 flex items-center gap-2">
        <Readout className="text-accent">
          {t.comments}
          {count > 0 && ` · ${count}`}
        </Readout>
        <span aria-hidden="true" className="ruler flex-1 text-cream-2/30" />
      </h3>

      {status === "loading" && <PixelBar cells={12} className="w-32" />}
      {status === "error" && (
        <p className="font-mono text-xs font-bold text-accent">
          {t.loadFailed} ·{" "}
          <button type="button" className="min-h-11 underline underline-offset-2" onClick={() => setAttempt((a) => a + 1)}>
            {t.retry}
          </button>
        </p>
      )}
      {status === "off" && <p className="font-accent text-lg italic text-cream-2">{m.me.off}</p>}
      {status === "ready" && list && list.length === 0 && <p className="font-accent text-lg italic text-cream-2">{t.noComments}</p>}

      {list && list.length > 0 && (
        <ul className="flex flex-col gap-4">
          {list.map((c) => (
            <li key={c.id} className="flex gap-3">
              <Avatar name={c.author.name} size={34} />
              <div className="min-w-0 flex-1">
                <p className="flex items-baseline gap-2 font-mono text-[11px] font-bold uppercase tracking-wide">
                  <span className="truncate text-cream">{c.author.name}</span>
                  <span className="shrink-0 font-medium text-cream-2">
                    <TimeAgo iso={c.createdAt} />
                  </span>
                </p>
                <p className="mt-1 whitespace-pre-line break-words text-[15px] leading-snug text-cream">{c.body}</p>
                {c.mine && (
                  <button
                    type="button"
                    onClick={() => remove(c)}
                    className="-ml-2 mt-0.5 inline-flex min-h-9 items-center gap-1 px-2 font-mono text-[11px] font-bold uppercase tracking-wide text-cream-2 active:text-accent"
                  >
                    <Icon name="trash" size={13} /> {t.delete}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <div ref={end} />

      {/* scrivere: serve l'account */}
      <div className="mt-6">
        {user ? (
          <form onSubmit={send} className="flex items-end gap-2">
            <label htmlFor="comment-input" className="sr-only">
              {t.placeholder}
            </label>
            <textarea
              id="comment-input"
              ref={inputRef}
              rows={2}
              maxLength={MAX_COMMENT}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t.placeholder}
              className="min-h-12 flex-1 resize-none border-[3px] border-cream bg-surface px-3 py-2 text-base text-cream placeholder:text-cream-2/70"
            />
            <button
              type="submit"
              disabled={!text.trim() || sending}
              aria-label={sending ? t.sending : t.send}
              className="grid size-12 shrink-0 place-items-center border-[3px] border-card-ink bg-signal text-card-ink shadow-[3px_3px_0_var(--color-cream)] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none disabled:opacity-40"
            >
              <Icon name="send" size={20} strokeWidth={2.5} />
            </button>
          </form>
        ) : (
          configured && (
            <Link
              href="/accedi"
              className="flex min-h-12 items-center justify-center gap-2 border-[3px] border-cream/50 px-4 font-display text-sm font-extrabold uppercase tracking-wide text-cream active:bg-surface-2"
            >
              <Icon name="user" size={18} /> {t.signInToComment}
            </Link>
          )
        )}
        {user && text.length > MAX_COMMENT - 80 && (
          <p className="mt-1 text-right font-mono text-[11px] font-bold text-cream-2">{t.left(MAX_COMMENT - text.length)}</p>
        )}
      </div>
    </section>
  );
}
