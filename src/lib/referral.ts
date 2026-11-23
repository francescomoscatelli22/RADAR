import type { IconName } from "@/components/ui/Icon";
import type { BrandPathName } from "./brand-paths";

/*
  "Come ci hai conosciuto?" (registrazione). L'elenco è un dato: per aggiungere un'opzione basta una riga qui.
  - `brand`: logo preso da brand-paths.ts (il nome del servizio è lo stesso in tutte le lingue)
  - `icon` + `generic`: icona di Radar e nome tradotto in lib/i18n.ts (auth.wizard.referral.generic)
  La risposta si salva sull'account (user_metadata.referral), non nel database dei contenuti.
*/

export type ReferralGroup = "social" | "community" | "search" | "media" | "people";

export const REFERRAL_GROUPS: ReferralGroup[] = ["social", "community", "search", "media", "people"];

export type GenericKey = "chatbot" | "podcast" | "newsletter" | "blog" | "friend" | "colleague" | "school" | "event" | "ad" | "other";

export type ReferralOption = {
  id: string;
  group: ReferralGroup;
} & (
  | { brand: BrandPathName; label: string }
  | { icon: IconName; generic: GenericKey }
);

export const REFERRAL_OPTIONS: ReferralOption[] = [
  // social
  { id: "youtube", group: "social", brand: "youtube", label: "YouTube" },
  { id: "instagram", group: "social", brand: "instagram", label: "Instagram" },
  { id: "tiktok", group: "social", brand: "tiktok", label: "TikTok" },
  { id: "facebook", group: "social", brand: "facebook", label: "Facebook" },
  { id: "x", group: "social", brand: "x", label: "X" },
  { id: "linkedin", group: "social", brand: "linkedin", label: "LinkedIn" },
  { id: "threads", group: "social", brand: "threads", label: "Threads" },
  { id: "pinterest", group: "social", brand: "pinterest", label: "Pinterest" },
  { id: "snapchat", group: "social", brand: "snapchat", label: "Snapchat" },
  { id: "bluesky", group: "social", brand: "bluesky", label: "Bluesky" },
  { id: "mastodon", group: "social", brand: "mastodon", label: "Mastodon" },
  { id: "twitch", group: "social", brand: "twitch", label: "Twitch" },
  { id: "whatsapp", group: "social", brand: "whatsapp", label: "WhatsApp" },
  { id: "telegram", group: "social", brand: "telegram", label: "Telegram" },
  { id: "discord", group: "social", brand: "discord", label: "Discord" },
  { id: "wechat", group: "social", brand: "wechat", label: "WeChat" },
  { id: "line", group: "social", brand: "line", label: "LINE" },
  // community e piattaforme per chi crea
  { id: "reddit", group: "community", brand: "reddit", label: "Reddit" },
  { id: "hackernews", group: "community", brand: "hackernews", label: "Hacker News" },
  { id: "producthunt", group: "community", brand: "producthunt", label: "Product Hunt" },
  { id: "github", group: "community", brand: "github", label: "GitHub" },
  { id: "medium", group: "community", brand: "medium", label: "Medium" },
  { id: "substack", group: "community", brand: "substack", label: "Substack" },
  { id: "behance", group: "community", brand: "behance", label: "Behance" },
  { id: "dribbble", group: "community", brand: "dribbble", label: "Dribbble" },
  { id: "figma", group: "community", brand: "figma", label: "Figma" },
  { id: "quora", group: "community", brand: "quora", label: "Quora" },
  // ricerca e assistenti AI
  { id: "google", group: "search", brand: "google", label: "Google" },
  { id: "duckduckgo", group: "search", brand: "duckduckgo", label: "DuckDuckGo" },
  { id: "brave", group: "search", brand: "brave", label: "Brave" },
  { id: "claude", group: "search", brand: "claude", label: "Claude" },
  { id: "gemini", group: "search", brand: "gemini", label: "Gemini" },
  { id: "perplexity", group: "search", brand: "perplexity", label: "Perplexity" },
  { id: "chatbot", group: "search", icon: "sparkle", generic: "chatbot" },
  // contenuti e negozi di app
  { id: "podcast", group: "media", icon: "headphones", generic: "podcast" },
  { id: "spotify", group: "media", brand: "spotify", label: "Spotify" },
  { id: "applepodcasts", group: "media", brand: "applepodcasts", label: "Apple Podcasts" },
  { id: "newsletter", group: "media", icon: "mail", generic: "newsletter" },
  { id: "blog", group: "media", icon: "article", generic: "blog" },
  { id: "wikipedia", group: "media", brand: "wikipedia", label: "Wikipedia" },
  { id: "appstore", group: "media", brand: "appstore", label: "App Store" },
  { id: "googleplay", group: "media", brand: "googleplay", label: "Google Play" },
  // persone e luoghi
  { id: "friend", group: "people", icon: "users", generic: "friend" },
  { id: "colleague", group: "people", icon: "briefcase", generic: "colleague" },
  { id: "school", group: "people", icon: "cap", generic: "school" },
  { id: "event", group: "people", icon: "calendar", generic: "event" },
  { id: "ad", group: "people", icon: "megaphone", generic: "ad" },
  { id: "other", group: "people", icon: "dots", generic: "other" },
];

export const REFERRAL_IDS = new Set(REFERRAL_OPTIONS.map((o) => o.id));
