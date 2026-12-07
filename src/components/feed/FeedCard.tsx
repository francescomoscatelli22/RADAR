"use client";

import { memo, useState } from "react";
import { PLATFORM_FORMAT, prettyDuration, shownText, thumbUrl, timeAgo, type FeedItem } from "@/lib/feed";
import { LOCALE } from "@/lib/languages";
import { radar, useIsFollowing, useLang, useT } from "@/lib/store";
import { useNow } from "@/lib/clock";
import { toast } from "@/lib/toast";
import { openSignal } from "@/lib/sheet";
import SocialBar from "./SocialBar";
import Icon, { type IconName } from "@/components/ui/Icon";

/*
  Una card per formato, in stile zine ma organizzata come un post di un social:
  in alto la fonte (con "Segui"), poi il contenuto, in basso le azioni (mi piace, commenti, ricondividi, condividi, salva).
  Toccando la card si apre il segnale per intero nel pop-up (SignalSheet): da lì si va alla fonte originale.
  Si salva solo titolo, anteprima e link: il contenuto resta sul sito originale.
*/

export const FORMAT_STYLE = {
  video: { icon: "play", bg: "bg-card-video" },
  article: { icon: "article", bg: "bg-card-article" },
  podcast: { icon: "headphones", bg: "bg-card-audio" },
  thread: { icon: "message", bg: "bg-card-thread" },
  release: { icon: "package", bg: "bg-card-code" },
} as const satisfies Record<string, { icon: IconName; bg: string }>;

/**
 * Miniatura in tre tentativi: versione leggera (wsrv.nl) → immagine originale → niente.
 * Così se il servizio di ridimensionamento non risponde, l'immagine si vede lo stesso.
 */
export function Thumb({ src, width, height, className }: { src: string; width: number; height?: number; className: string }) {
  const [step, setStep] = useState(0);
  const light = thumbUrl(src, width, height);
  const url = step === 0 ? light : step === 1 && light !== src ? src : null;
  if (!url) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- immagini di siti esterni sconosciuti: non si possono elencare per next/image
    <img
      src={url}
      alt=""
      width={width}
      height={height}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setStep((s) => (s === 0 && light !== src ? 1 : 2))}
      className={className}
    />
  );
}

/** "5 min": si aggiorna da sola ogni minuto, senza ridisegnare la card. */
export function TimeAgo({ iso }: { iso: string }) {
  const now = useNow();
  const lang = useLang();
  return (
    <time dateTime={iso} title={new Date(iso).toLocaleString(LOCALE[lang])}>
      {timeAgo(iso, now, lang)}
    </time>
  );
}

/** Le release hanno titoli come "v0.40.17": davanti ci mettiamo il nome del progetto. */
export function displayTitle(item: FeedItem, title: string) {
  return item.platform === "github" && !title.toLowerCase().includes(item.source.name.toLowerCase()) ? `${item.source.name} ${title}` : title;
}

/** "Segui" accanto al nome della fonte (si annulla dalla notifica). */
export function FollowPill({ item, tone }: { item: FeedItem; tone: "card" | "sheet" }) {
  const following = useIsFollowing(item.source.id);
  const m = useT();
  const toggle = () => {
    const f = { ids: [item.source.id], name: item.source.name, platform: item.platform };
    radar.toggleFollow(f);
    toast(following ? m.card.unfollowed(f.name) : m.card.followed(f.name), { label: m.undo, run: () => radar.toggleFollow(f) });
  };
  const colors =
    tone === "card"
      ? following
        ? "border-card-ink bg-card-ink text-cream"
        : "border-card-ink text-card-ink active:bg-card-ink/15"
      : following
        ? "border-signal bg-signal text-card-ink"
        : "border-cream/60 text-cream active:bg-surface-2";
  return (
    <button
      type="button"
      aria-pressed={following}
      aria-label={following ? m.card.unfollowAria(item.source.name) : m.card.followAria(item.source.name)}
      onClick={toggle}
      // area di tocco alta 44 px, il bordo visibile è più basso
      className="relative z-10 -my-2 flex h-11 shrink-0 items-center"
    >
      <span className={`inline-flex h-7 items-center gap-1 rounded-full border-2 px-2.5 font-mono text-[11px] font-bold uppercase tracking-wide transition-colors duration-150 motion-reduce:transition-none ${colors}`}>
        {following ? <Icon name="check" size={12} strokeWidth={3} /> : <Icon name="plus" size={12} strokeWidth={3} />}
        {following ? m.social.following : m.social.follow}
      </span>
    </button>
  );
}

function FeedCardBase({ item, index = 0 }: { item: FeedItem; index?: number }) {
  const lang = useLang();
  const m = useT();
  // titolo e anteprima nella lingua dell'utente (se il server li ha tradotti), altrimenti l'originale
  const shown = shownText(item, lang);
  const format = PLATFORM_FORMAT[item.platform];
  const fmt = FORMAT_STYLE[format];
  const title = displayTitle(item, shown.title);
  const isVideo = item.platform === "youtube";
  const isPodcast = item.platform === "podcast";
  const duration = isPodcast ? prettyDuration(item.meta.duration) : null;

  return (
    <article
      className={`rise relative border-[3px] border-card-ink ${fmt.bg} text-card-ink shadow-zine transition-transform duration-100 active:translate-x-0.5 active:translate-y-0.5 motion-reduce:transition-none`}
      style={{ animationDelay: `${Math.min(index, 6) * 40}ms` }}
    >
      {/* chi lo pubblica, come l'autore di un post */}
      <header className="flex items-center gap-2 px-4 pb-1 pt-3">
        <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-card-ink text-cream">
          <Icon name={fmt.icon} size={14} strokeWidth={2.5} filled={isVideo} />
        </span>
        <p className="min-w-0 flex-1 truncate font-mono text-[11px] font-bold uppercase tracking-wide">
          {item.source.name}
          <span className="font-medium opacity-70">
            {" · "}
            <TimeAgo iso={item.publishedAt} />
          </span>
        </p>
        <FollowPill item={item} tone="card" />
      </header>

      {isVideo && item.image && (
        <div className="relative mt-2 aspect-video overflow-hidden border-y-[3px] border-card-ink bg-card-ink">
          <Thumb src={item.image} width={640} className="size-full object-cover" />
          <div className="halftone pointer-events-none absolute inset-0" />
          <span className="absolute inset-0 grid place-items-center">
            <span className="grid size-14 place-items-center rounded-full border-[3px] border-card-ink bg-cream text-card-ink shadow-zine-ink">
              <Icon name="play" size={24} filled className="translate-x-0.5" />
            </span>
          </span>
        </div>
      )}

      <div className="flex gap-3 px-4 pb-1 pt-2">
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 bg-card-ink px-2 py-1 font-mono text-[11px] font-bold uppercase leading-none tracking-[0.12em] text-cream">
              {m.formatOne[format]}
            </span>
            {item.platform === "hn" && item.meta.points !== undefined && (
              <span className="font-mono text-[11px] font-bold">▲ {item.meta.points}</span>
            )}
            {duration && <span className="font-mono text-[11px] font-bold">{duration}</span>}
            {shown.translated && (
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] opacity-70">· {m.translated}</span>
            )}
          </div>

          <h2 className="font-display text-xl font-extrabold leading-[1.15] tracking-tight [text-wrap:balance]">
            {/* tutta la card apre il segnale: il pulsante del titolo ha un'area di tocco "stirata" su tutta la card */}
            <button
              type="button"
              onClick={() => openSignal(item)}
              aria-label={m.social.open(title)}
              aria-haspopup="dialog"
              className="text-left after:absolute after:inset-0 after:content-['']"
            >
              <span className="line-clamp-4">{title}</span>
            </button>
          </h2>

          {!isVideo && item.platform !== "hn" && shown.summary && (
            <p className="mt-2 line-clamp-3 font-reading text-[15px] leading-snug text-card-ink/80">{shown.summary}</p>
          )}
          {item.platform === "hn" && item.meta.comments !== undefined && (
            <p className="mt-2 font-mono text-[11px] font-bold">{m.card.comments(item.meta.comments)}</p>
          )}
        </div>

        {!isVideo && item.image && (
          <Thumb
            src={item.image}
            width={76}
            height={76}
            className={`size-[76px] shrink-0 border-[3px] border-card-ink bg-card-ink/15 object-cover ${isPodcast ? "" : "self-start"}`}
          />
        )}
      </div>

      <footer className="px-1.5 pb-1">
        <SocialBar item={item} tone="card" />
      </footer>
    </article>
  );
}

const FeedCard = memo(FeedCardBase);
export default FeedCard;

/** Segnaposto della card mentre i dati arrivano (stessa altezza circa, così la pagina non salta). */
export function FeedCardSkeleton() {
  return (
    <div aria-hidden="true" className="border-[3px] border-cream/15 bg-surface p-4">
      <div className="skeleton mb-3 h-5 w-20" />
      <div className="skeleton mb-2 h-6 w-full" />
      <div className="skeleton mb-4 h-6 w-3/4" />
      <div className="skeleton h-4 w-1/2" />
    </div>
  );
}
