import type { FeedItem, Platform } from "@/lib/feed";
import { cleanSourceName } from "@/lib/feed";
import type { serverDb } from "./db";

/* Lettura dei segnali dal database, condivisa da feed, profilo e attività. Solo lato server. */

export type Db = NonNullable<ReturnType<typeof serverDb>>;

export type ItemRow = {
  id: string;
  platform: Platform;
  title: string;
  url: string;
  published_at: string;
  summary: string;
  image_url: string | null;
  topics: string[];
  lang: string | null;
  meta: Record<string, unknown> | null;
  source_id: string;
  sources: { name: string } | { name: string }[] | null;
};

export const ITEM_COLUMNS = "id, platform, title, url, published_at, summary, image_url, topics, lang, meta, source_id, sources(name)";
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function toItem(r: ItemRow): FeedItem {
  const src = Array.isArray(r.sources) ? r.sources[0] : r.sources;
  const m = r.meta ?? {};
  const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);
  const num = (v: unknown) => (typeof v === "number" ? v : undefined);
  return {
    id: r.id,
    platform: r.platform,
    title: r.title,
    url: r.url,
    publishedAt: r.published_at,
    summary: r.summary,
    image: r.image_url,
    topics: r.topics,
    lang: r.lang,
    source: { id: r.source_id, name: cleanSourceName(src?.name ?? "") },
    meta: {
      duration: str(m.duration),
      points: num(m.points),
      comments: num(m.comments),
      discussionUrl: str(m.discussion_url),
      releaseTitle: str(m.release_title),
    },
  };
}

/** I segnali con questi id, nello stesso ordine (quelli spariti dal database si saltano). */
export async function itemsById(db: Db, ids: string[]): Promise<FeedItem[]> {
  const valid = ids.filter((id) => UUID.test(id));
  if (!valid.length) return [];
  const { data } = await db.from("items").select(ITEM_COLUMNS).in("id", valid);
  const byId = new Map(((data ?? []) as unknown as ItemRow[]).map((r) => [r.id, toItem(r)]));
  return valid.flatMap((id) => byId.get(id) ?? []);
}
