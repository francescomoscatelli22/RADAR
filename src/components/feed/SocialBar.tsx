"use client";

import { useState, type ReactNode } from "react";
import { shownText, type FeedItem } from "@/lib/feed";
import { radar, useIsSaved, useLang, useT } from "@/lib/store";
import { react, useStats } from "@/lib/social";
import { openSignal, useSocialFeedback } from "@/lib/sheet";
import { toast } from "@/lib/toast";
import Icon, { type IconName } from "@/components/ui/Icon";

/*
  Le azioni di un segnale, come in un social: mi piace, commenti, ricondividi (con i numeri), condividi, salva.
  "card" = sui blocchi colorati del feed (inchiostro scuro); "sheet" = nel pop-up su fondo scuro.
*/

const compact = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1)}k` : String(n));

function Action({
  icon,
  label,
  count,
  pressed,
  filled,
  tone,
  onClick,
}: {
  icon: IconName;
  label: string;
  count?: number;
  pressed?: boolean;
  filled?: boolean;
  tone: "card" | "sheet";
  onClick: () => void;
}) {
  const colors =
    tone === "card"
      ? "active:bg-card-ink/15 aria-pressed:bg-card-ink aria-pressed:text-cream"
      : "text-cream active:bg-surface-2 aria-pressed:bg-signal aria-pressed:text-card-ink";
  return (
    <button
      type="button"
      aria-label={count ? `${label} (${count})` : label}
      aria-pressed={pressed}
      onClick={onClick}
      className={`relative z-10 inline-flex h-11 min-w-11 items-center justify-center gap-1 rounded-full px-2.5 font-mono text-xs font-bold transition-colors duration-150 motion-reduce:transition-none ${colors}`}
    >
      <Icon name={icon} size={20} filled={filled} />
      {count ? <span aria-hidden="true">{compact(count)}</span> : null}
    </button>
  );
}

export default function SocialBar({ item, tone, onComment }: { item: FeedItem; tone: "card" | "sheet"; onComment?: () => void }) {
  const stats = useStats(item.id);
  const isSaved = useIsSaved(item.id);
  const lang = useLang();
  const m = useT();
  const t = m.social;
  const feedback = useSocialFeedback();
  const [copied, setCopied] = useState(false);

  const like = async () => feedback(await react(item, "like", !stats?.liked), "like");

  const repost = async () => {
    const on = !stats?.reposted;
    const r = await react(item, "repost", on);
    if (r !== "ok") return feedback(r, "repost");
    toast(on ? t.reposted : t.unreposted, { label: m.undo, run: () => void react(item, "repost", !on) });
  };

  const share = async () => {
    const { title } = shownText(item, lang);
    try {
      if (navigator.share) {
        await navigator.share({ title, url: item.url });
        return;
      }
      await navigator.clipboard.writeText(item.url);
      setCopied(true);
      toast(m.card.linkCopied);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* l'utente ha chiuso il foglio di condivisione: niente da fare */
    }
  };

  // ogni salvataggio si può annullare subito dalla notifica in basso
  const toggleSaved = () => {
    const at = radar.get().saved.findIndex((s) => s.id === item.id);
    radar.toggleSaved(item);
    if (at === -1) toast(m.card.savedToast, { label: m.undo, run: () => radar.toggleSaved(item) });
    else toast(m.card.unsavedToast, { label: m.undo, run: () => radar.restoreSaved(item, at) });
  };

  const group = (children: ReactNode) => <div className="flex items-center">{children}</div>;

  return (
    <div className="flex items-center justify-between gap-1">
      {group(
        <>
          <Action icon="heart" tone={tone} label={stats?.liked ? t.unlike : t.like} count={stats?.likes} pressed={stats?.liked ?? false} filled={stats?.liked} onClick={like} />
          <Action icon="message" tone={tone} label={t.comment} count={stats?.comments} onClick={onComment ?? (() => openSignal(item, "comments"))} />
          <Action icon="repost" tone={tone} label={stats?.reposted ? t.unrepost : t.repost} count={stats?.reposts} pressed={stats?.reposted ?? false} onClick={repost} />
        </>,
      )}
      {group(
        <>
          <Action icon={copied ? "check" : "share"} tone={tone} label={copied ? m.card.linkCopied : m.card.share} onClick={share} />
          <Action icon="bookmark" tone={tone} label={isSaved ? m.card.unsave : m.card.save} pressed={isSaved} filled={isSaved} onClick={toggleSaved} />
        </>,
      )}
    </div>
  );
}
