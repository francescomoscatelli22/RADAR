import "server-only";
import type { User } from "@supabase/supabase-js";
import type { Db } from "./items";

/*
  Parte "social" lato server: chi sta chiedendo (dal token dell'account), il suo nome pubblico,
  e la risposta da dare se le tabelle social non sono ancora state create (supabase/social.sql).
*/

/** L'utente che fa la richiesta (intestazione "Authorization: Bearer <token>"), o null se è un ospite. */
export async function viewer(request: Request, db: Db): Promise<User | null> {
  const auth = request.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token) return null;
  const { data, error } = await db.auth.getUser(token);
  return error ? null : data.user;
}

/** Il nome che gli altri vedono: nome e cognome dati in registrazione (o da Google/GitHub), altrimenti l'inizio dell'email. */
export function publicName(user: User) {
  const m = user.user_metadata ?? {};
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const full = str(m.full_name) || str(m.name) || `${str(m.first_name)} ${str(m.last_name)}`.trim();
  return (full || (user.email ?? "").split("@")[0] || "Raidar").slice(0, 60);
}

/** Tiene aggiornato il nome pubblico (si chiama a ogni azione: costa una scrittura piccola). */
export async function touchProfile(db: Db, user: User) {
  await db.from("profiles").upsert({ user_id: user.id, name: publicName(user), updated_at: new Date().toISOString() });
}

/** true se l'errore dice che tabelle o funzione social non esistono ancora. */
export function isMissing(error: { code?: string } | null | undefined) {
  return Boolean(error && ["42P01", "42883", "PGRST202", "PGRST205"].includes(error.code ?? ""));
}

export const socialOff = () => Response.json({ error: "social-off" }, { status: 503 });
export const needAuth = () => Response.json({ error: "auth" }, { status: 401 });
export const failed = () => Response.json({ error: "failed" }, { status: 502 });

export type Stats = { likes: number; comments: number; reposts: number; liked: boolean; reposted: boolean };

export async function statsFor(db: Db, ids: string[], viewerId: string | null) {
  const { data, error } = await db.rpc("item_social", { ids, viewer: viewerId ?? "00000000-0000-0000-0000-000000000000" });
  if (error) return { error };
  const stats: Record<string, Stats> = {};
  for (const r of (data ?? []) as ({ item_id: string } & Stats)[]) {
    stats[r.item_id] = { likes: r.likes, comments: r.comments, reposts: r.reposts, liked: r.liked, reposted: r.reposted };
  }
  return { stats };
}
