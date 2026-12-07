import { serverDb } from "@/lib/server/db";
import { itemsById } from "@/lib/server/items";
import { attachTranslations } from "@/lib/server/translate";
import { failed, isMissing, needAuth, socialOff, viewer } from "@/lib/server/social";
import { isLang } from "@/lib/languages";
import type { FeedItem } from "@/lib/feed";

/*
  L'attività dell'utente, per il suo profilo (serve l'account):
   GET /api/me?tab=counts                     → quanti mi piace, commenti, ricondivisioni
   GET /api/me?tab=likes|reposts|comments     → la lista, dal più recente, 20 alla volta (cursore = data)
*/

const PAGE = 20;

export type Activity = { at: string; item: FeedItem; comment?: { id: string; body: string } };

export async function GET(request: Request) {
  const db = serverDb();
  if (!db) return socialOff();
  const user = await viewer(request, db);
  if (!user) return needAuth();
  const p = new URL(request.url).searchParams;
  const tab = p.get("tab");
  const headers = { "Cache-Control": "no-store" };

  if (tab === "counts") {
    const count = (table: string) => db.from(table).select("*", { count: "exact", head: true }).eq("user_id", user.id);
    const [l, c, r] = await Promise.all([count("likes"), count("comments"), count("reposts")]);
    const error = l.error ?? c.error ?? r.error;
    if (error) return isMissing(error) ? socialOff() : failed();
    return Response.json({ likes: l.count ?? 0, comments: c.count ?? 0, reposts: r.count ?? 0 }, { headers });
  }

  const table = tab === "likes" ? "likes" : tab === "reposts" ? "reposts" : tab === "comments" ? "comments" : null;
  if (!table) return Response.json({ error: "bad-request" }, { status: 400 });

  let query = db
    .from(table)
    .select(table === "comments" ? "id, body, created_at, item_id" : "created_at, item_id")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(PAGE + 1);
  const cursor = p.get("cursor");
  if (cursor && !Number.isNaN(Date.parse(cursor))) query = query.lt("created_at", cursor);
  const { data, error } = await query;
  if (error) return isMissing(error) ? socialOff() : failed();

  const rows = (data ?? []) as unknown as { id?: string; body?: string; created_at: string; item_id: string }[];
  const page = rows.slice(0, PAGE);
  const items = await itemsById(db, [...new Set(page.map((r) => r.item_id))]);
  const lang = p.get("lang");
  if (isLang(lang)) await attachTranslations(db, items, lang, 2000);
  const byId = new Map(items.map((i) => [i.id, i]));

  const list: Activity[] = page.flatMap((r) => {
    const item = byId.get(r.item_id);
    if (!item) return [];
    return [{ at: r.created_at, item, ...(r.id ? { comment: { id: r.id, body: r.body ?? "" } } : {}) }];
  });
  const last = page[page.length - 1];
  return Response.json({ list, next: rows.length > PAGE && last ? last.created_at : null }, { headers });
}
