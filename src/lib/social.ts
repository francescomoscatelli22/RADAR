"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { FeedItem } from "@/lib/feed";
import { supabaseBrowser } from "@/lib/supabase-browser";

/*
  Parte "social" nell'app: mi piace, ricondivisioni e commenti dei segnali (dati su Supabase, via /api/social e /api/comments).
  - I contatori si chiedono a gruppi: le card visibili nello stesso momento fanno una sola richiesta.
  - Mi piace e ricondividi cambiano subito sullo schermo; se il server rifiuta si torna indietro.
  - Senza account si può leggere tutto; per agire serve accedere (le funzioni restituiscono "auth").
*/

export type Stats = { likes: number; comments: number; reposts: number; liked: boolean; reposted: boolean };
export type Result = "ok" | "auth" | "off" | "error";
export type Comment = { id: string; body: string; createdAt: string; author: { id: string; name: string }; mine: boolean };
export type Activity = { at: string; item: FeedItem; comment?: { id: string; body: string } };

const EMPTY: Stats = { likes: 0, comments: 0, reposts: 0, liked: false, reposted: false };

let stats = new Map<string, Stats>();
let off = false; // tabelle social non ancora create in Supabase
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};

/** Intestazione con il token dell'account (vuota per gli ospiti). */
export async function authHeaders(): Promise<Record<string, string>> {
  const pending = supabaseBrowser();
  if (!pending) return {};
  try {
    const { data } = await (await pending).auth.getSession();
    return data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {};
  } catch {
    return {};
  }
}

const resultOf = (status: number): Result => (status === 401 ? "auth" : status === 503 ? "off" : "error");

/* ---------- contatori, chiesti a gruppi ---------- */

const queue = new Set<string>();
const asked = new Set<string>();
let timer: ReturnType<typeof setTimeout> | undefined;

async function flush() {
  timer = undefined;
  const ids = [...queue].slice(0, 100);
  ids.forEach((id) => queue.delete(id));
  if (queue.size) timer = setTimeout(flush, 0);
  if (!ids.length) return;
  try {
    const res = await fetch(`/api/social?ids=${ids.join(",")}`, { headers: await authHeaders() });
    if (res.status === 503) {
      off = true;
      emit();
      return;
    }
    if (!res.ok) throw new Error(String(res.status));
    const data = (await res.json()) as { stats: Record<string, Stats> };
    off = false;
    for (const id of ids) stats.set(id, data.stats[id] ?? EMPTY);
    stats = new Map(stats);
    emit();
  } catch {
    ids.forEach((id) => asked.delete(id)); // si riproverà quando la card ricompare
  }
}

function request(id: string) {
  if (asked.has(id)) return;
  asked.add(id);
  queue.add(id);
  timer ??= setTimeout(flush, 40);
}

/** Contatori di un segnale (null finché non arrivano o se la parte social non è attiva). */
export function useStats(id: string): Stats | null {
  useEffect(() => request(id), [id]);
  return useSyncExternalStore(
    subscribe,
    () => stats.get(id) ?? null,
    () => null,
  );
}

/** true se le tabelle social non sono ancora state create. */
export function useSocialOff() {
  return useSyncExternalStore(
    subscribe,
    () => off,
    () => false,
  );
}

/** Cambiando account i "mi piace" tuoi cambiano: si ricomincia da capo. */
export function resetSocial() {
  stats = new Map();
  asked.clear();
  emit();
}

function patch(id: string, change: (s: Stats) => Stats) {
  stats = new Map(stats);
  stats.set(id, change(stats.get(id) ?? EMPTY));
  emit();
}

/** Mette o toglie mi piace / ricondivisione. Lo schermo cambia subito; se il server rifiuta torna com'era. */
export async function react(item: FeedItem, kind: "like" | "repost", on: boolean): Promise<Result> {
  const headers = await authHeaders();
  if (!headers.Authorization) return "auth";
  const before = stats.get(item.id) ?? EMPTY;
  patch(item.id, (s) =>
    kind === "like"
      ? { ...s, liked: on, likes: Math.max(0, s.likes + (on === s.liked ? 0 : on ? 1 : -1)) }
      : { ...s, reposted: on, reposts: Math.max(0, s.reposts + (on === s.reposted ? 0 : on ? 1 : -1)) },
  );
  try {
    const res = await fetch("/api/social", {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ itemId: item.id, kind, on }),
    });
    if (!res.ok) {
      patch(item.id, () => before);
      return resultOf(res.status);
    }
    const data = (await res.json()) as { stats: Stats };
    patch(item.id, () => data.stats);
    activityChanged();
    return "ok";
  } catch {
    patch(item.id, () => before);
    return "error";
  }
}

/* ---------- commenti ---------- */

export async function fetchComments(itemId: string): Promise<Comment[] | Result> {
  try {
    const res = await fetch(`/api/comments?item=${itemId}`, { headers: await authHeaders() });
    if (!res.ok) return resultOf(res.status);
    return ((await res.json()) as { comments: Comment[] }).comments;
  } catch {
    return "error";
  }
}

export async function postComment(itemId: string, body: string): Promise<Comment | Result> {
  const headers = await authHeaders();
  if (!headers.Authorization) return "auth";
  try {
    const res = await fetch("/api/comments", {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ itemId, body }),
    });
    if (!res.ok) return resultOf(res.status);
    const { comment } = (await res.json()) as { comment: Comment };
    patch(itemId, (s) => ({ ...s, comments: s.comments + 1 }));
    activityChanged();
    return comment;
  } catch {
    return "error";
  }
}

export async function deleteComment(itemId: string, id: string): Promise<Result> {
  const headers = await authHeaders();
  if (!headers.Authorization) return "auth";
  try {
    const res = await fetch(`/api/comments?id=${id}`, { method: "DELETE", headers });
    if (!res.ok) return resultOf(res.status);
    patch(itemId, (s) => ({ ...s, comments: Math.max(0, s.comments - 1) }));
    activityChanged();
    return "ok";
  } catch {
    return "error";
  }
}

/* ---------- attività per il profilo ---------- */

// cresce a ogni mi piace / commento / ricondivisione: il profilo sa che deve ricaricare
let activityVersion = 0;
function activityChanged() {
  activityVersion++;
  emit();
}
export function useActivityVersion() {
  return useSyncExternalStore(
    subscribe,
    () => activityVersion,
    () => 0,
  );
}

export type Counts = { likes: number; comments: number; reposts: number };

export async function fetchCounts(): Promise<Counts | Result> {
  const headers = await authHeaders();
  if (!headers.Authorization) return "auth";
  try {
    const res = await fetch("/api/me?tab=counts", { headers });
    if (!res.ok) return resultOf(res.status);
    return (await res.json()) as Counts;
  } catch {
    return "error";
  }
}

export async function fetchActivity(
  tab: "likes" | "reposts" | "comments",
  lang: string,
  cursor: string | null,
): Promise<{ list: Activity[]; next: string | null } | Result> {
  const headers = await authHeaders();
  if (!headers.Authorization) return "auth";
  const qs = new URLSearchParams({ tab, lang });
  if (cursor) qs.set("cursor", cursor);
  try {
    const res = await fetch(`/api/me?${qs}`, { headers });
    if (!res.ok) return resultOf(res.status);
    return (await res.json()) as { list: Activity[]; next: string | null };
  } catch {
    return "error";
  }
}
