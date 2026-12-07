import { serverDb } from "@/lib/server/db";
import { UUID } from "@/lib/server/items";
import { failed, isMissing, needAuth, socialOff, touchProfile, viewer } from "@/lib/server/social";

/*
  GET    /api/comments?item=<id>      → i commenti di un segnale, dal più vecchio (leggibili da tutti)
  POST   /api/comments { itemId, body } → nuovo commento (serve l'account, massimo 500 caratteri)
  DELETE /api/comments?id=<id>        → cancella un tuo commento
*/

export type CommentOut = { id: string; body: string; createdAt: string; author: { id: string; name: string }; mine: boolean };

const MAX = 500;

export async function GET(request: Request) {
  const db = serverDb();
  if (!db) return socialOff();
  const item = new URL(request.url).searchParams.get("item") ?? "";
  if (!UUID.test(item)) return Response.json({ error: "bad-request" }, { status: 400 });

  const [user, res] = await Promise.all([
    viewer(request, db),
    db.from("comments").select("id, body, created_at, user_id").eq("item_id", item).order("created_at").limit(200),
  ]);
  if (res.error) return isMissing(res.error) ? socialOff() : failed();
  const rows = res.data ?? [];
  const authors = [...new Set(rows.map((r) => r.user_id as string))];
  const { data: profiles } = authors.length ? await db.from("profiles").select("user_id, name").in("user_id", authors) : { data: [] };
  const names = new Map((profiles ?? []).map((p) => [p.user_id as string, p.name as string]));

  const comments: CommentOut[] = rows.map((r) => ({
    id: r.id,
    body: r.body,
    createdAt: r.created_at,
    author: { id: r.user_id, name: names.get(r.user_id) || "Raidar" },
    mine: r.user_id === user?.id,
  }));
  return Response.json({ comments }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const db = serverDb();
  if (!db) return socialOff();
  const user = await viewer(request, db);
  if (!user) return needAuth();
  const body = (await request.json().catch(() => null)) as { itemId?: string; body?: string } | null;
  const text = (body?.body ?? "").trim().slice(0, MAX);
  if (!UUID.test(body?.itemId ?? "") || !text) return Response.json({ error: "bad-request" }, { status: 400 });

  await touchProfile(db, user);
  const { data, error } = await db
    .from("comments")
    .insert({ item_id: body!.itemId, user_id: user.id, body: text })
    .select("id, body, created_at")
    .single();
  if (error) return isMissing(error) ? socialOff() : failed();
  const { data: p } = await db.from("profiles").select("name").eq("user_id", user.id).maybeSingle();
  const comment: CommentOut = {
    id: data.id,
    body: data.body,
    createdAt: data.created_at,
    author: { id: user.id, name: (p?.name as string) || "Raidar" },
    mine: true,
  };
  return Response.json({ comment });
}

export async function DELETE(request: Request) {
  const db = serverDb();
  if (!db) return socialOff();
  const user = await viewer(request, db);
  if (!user) return needAuth();
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!UUID.test(id)) return Response.json({ error: "bad-request" }, { status: 400 });
  const { error } = await db.from("comments").delete().eq("id", id).eq("user_id", user.id);
  if (error) return isMissing(error) ? socialOff() : failed();
  return Response.json({ ok: true });
}
