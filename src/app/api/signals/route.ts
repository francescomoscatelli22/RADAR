import { after } from "next/server";
import { createClient } from "@supabase/supabase-js";
import type { Signal, SignalKind, SignalsResponse } from "@/lib/signals";
import type { FeedItem, Platform } from "@/lib/feed";
import { isLang } from "@/lib/languages";
import { attachTranslations } from "@/lib/server/translate";

/*
  Dati VERI per l'intro: contenuti raccolti da Radar tra i più recenti di ogni formato (le schede sul radar).
  A ogni apertura se ne sceglie un gruppo diverso (a sorte, tra quelli recenti), così le schede non sono sempre le stesse.
  Mai contenuti inventati: se il database non risponde non ci sono schede.
  Il database ha la sicurezza a livello di riga (RLS) attiva e nessuna regola di lettura,
  quindi il browser non può leggerlo da solo: lo legge questo server con la chiave di servizio
  (che non lascia mai il server) e restituisce solo titoli, fonti e numeri.
*/

type Row = {
  id: string;
  platform: Platform;
  summary: string;
  lang: string | null;
  title: string;
  published_at: string;
  meta: { points?: number; comments?: number } | null;
  sources: { name: string } | { name: string }[] | null;
};

const COLUMNS = "id, platform, summary, lang, title, published_at, meta, sources(name)";

// "ComfyUI (release)" → "ComfyUI"; "Hacker News: generative AI" → "Hacker News"
function cleanSource(name: string) {
  return name.replace(/\s*\(release\)\s*$/i, "").replace(/^Hacker News:.*$/i, "Hacker News");
}

// serve a riusare il traduttore del feed (stesse traduzioni salvate, tradotte una volta sola)
function toStub(row: Row): FeedItem {
  return {
    id: row.id,
    platform: row.platform,
    title: row.title,
    url: "",
    publishedAt: row.published_at,
    summary: row.summary,
    image: null,
    topics: [],
    lang: row.lang,
    source: { id: "", name: "" },
    meta: {},
  };
}

function toSignal(kind: SignalKind, row: Row, stub: FeedItem): Signal {
  const src = Array.isArray(row.sources) ? row.sources[0] : row.sources;
  const ageMinutes = Math.max(0, Math.round((Date.now() - new Date(row.published_at).getTime()) / 60000));
  return {
    kind,
    title: stub.tr?.title || row.title,
    source: cleanSource(src?.name ?? ""),
    ageMinutes,
    ...(kind === "thread" ? { points: row.meta?.points ?? 0, comments: row.meta?.comments ?? 0 } : {}),
  };
}

// come il feed: risposta entro ~3 secondi, le traduzioni ancora in corso finiscono in background
export const maxDuration = 30;

export async function GET(request: Request) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    return Response.json({ error: "Database non configurato" }, { status: 503 });
  }

  const db = createClient(url, key, { auth: { persistSession: false } });
  const latest = (platform: string, n: number) =>
    db
      .from("items")
      .select(COLUMNS)
      .eq("platform", platform)
      .order("published_at", { ascending: false })
      // stesso filtro del feed: tag tecnici di build non sono release da mostrare
      .not("title", "like", "ciflow/%")
      .not("title", "like", "trunk/%")
      .not("title", "ilike", "%alpha%")
      .not("title", "ilike", "%nightly%")
      .not("title", "like", "viable/%")
      .not("title", "match", "^b[0-9]+")
      .limit(n);

  const [video, articles, thread, release, podcast] = await Promise.all([
    latest("youtube", 24),
    latest("article", 40),
    latest("hn", 24),
    latest("github", 16),
    latest("podcast", 16),
  ]);

  if ([video, articles, thread, release, podcast].every((r) => r.error)) {
    return Response.json({ error: "Lettura non riuscita" }, { status: 502 });
  }

  // Contenuti veri e recenti di tutti i formati: si mescolano a sorte e se ne prendono al massimo 2 per formato,
  // così le schede sono varie e cambiano a ogni apertura (non sono sempre i soliti 10 ultimi).
  const pool: { kind: SignalKind; row: Row }[] = [
    ...((video.data as Row[] | null) ?? []).map((row) => ({ kind: "video" as const, row })),
    ...((articles.data as Row[] | null) ?? []).map((row) => ({ kind: "article" as const, row })),
    ...((thread.data as Row[] | null) ?? []).map((row) => ({ kind: "thread" as const, row })),
    ...((release.data as Row[] | null) ?? []).map((row) => ({ kind: "release" as const, row })),
    ...((podcast.data as Row[] | null) ?? []).map((row) => ({ kind: "podcast" as const, row })),
  ];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const perKind: Partial<Record<SignalKind, number>> = {};
  const picked: { kind: SignalKind; row: Row; stub: FeedItem }[] = [];
  for (const { kind, row } of pool) {
    if ((perKind[kind] ?? 0) >= 2) continue;
    perKind[kind] = (perKind[kind] ?? 0) + 1;
    picked.push({ kind, row, stub: toStub(row) });
    if (picked.length === 10) break;
  }

  // lingua scelta dall'utente: i titoli scritti in un'altra lingua arrivano tradotti
  const lang = new URL(request.url).searchParams.get("lang");
  let pending = 0;
  if (isLang(lang)) {
    const stubs = picked.map((p) => p.stub);
    const { done } = await attachTranslations(db, stubs, lang, 2500);
    after(() => done);
    pending = stubs.filter((i) => i.lang && i.lang !== lang && !i.tr).length;
  }

  const items: Signal[] = picked.map((p) => toSignal(p.kind, p.row, p.stub));
  const body: SignalsResponse = { items, ...(pending ? { pending } : {}) };
  return Response.json(body, { headers: { "Cache-Control": "no-store" } });
}
