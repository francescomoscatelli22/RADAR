import { serverDb } from "@/lib/server/db";
import { UUID } from "@/lib/server/items";
import { failed, isMissing, needAuth, socialOff, statsFor, touchProfile, viewer } from "@/lib/server/social";

/*
  GET  /api/social?ids=a,b,c  → contatori di mi piace, commenti, ricondivisioni (e se tu li hai già messi)
  POST /api/social  { itemId, kind: "like" | "repost", on: true | false }  → mette o toglie (serve l'account)
*/

export async function GET(request: Request) {
  const db = serverDb();
  if (!db) return socialOff();
  const ids = (new URL(request.url).searchParams.get("ids") ?? "")
    .split(",")
    .filter((id) => UUID.test(id))
    .slice(0, 100);
  if (!ids.length) return Response.json({ stats: {} });
  const user = await viewer(request, db);
  const res = await statsFor(db, ids, user?.id ?? null);
  if ("error" in res) return isMissing(res.error) ? socialOff() : failed();
  return Response.json({ stats: res.stats }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const db = serverDb();
  if (!db) return socialOff();
  const user = await viewer(request, db);
  if (!user) return needAuth();

  const body = (await request.json().catch(() => null)) as { itemId?: string; kind?: string; on?: boolean } | null;
  const itemId = body?.itemId ?? "";
  const table = body?.kind === "like" ? "likes" : body?.kind === "repost" ? "reposts" : null;
  if (!UUID.test(itemId) || !table || typeof body?.on !== "boolean") return Response.json({ error: "bad-request" }, { status: 400 });

  const { error } = body.on
    ? await db.from(table).upsert({ user_id: user.id, item_id: itemId }, { ignoreDuplicates: true })
    : await db.from(table).delete().eq("user_id", user.id).eq("item_id", itemId);
  if (error) return isMissing(error) ? socialOff() : failed();
  await touchProfile(db, user);

  const res = await statsFor(db, [itemId], user.id);
  if ("error" in res) return failed();
  return Response.json({ stats: res.stats[itemId] });
}
