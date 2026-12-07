import { after } from "next/server";
import { serverDb } from "@/lib/server/db";
import { attachTranslations } from "@/lib/server/translate";
import { ITEM_COLUMNS, UUID, toItem, type Db, type ItemRow } from "@/lib/server/items";
import { isLang } from "@/lib/languages";
import { FORMAT_PLATFORM, expandTopics, type FeedPage, type Format, type TopicNode } from "@/lib/feed";

/*
  Il feed. Parametri (tutti facoltativi):
   - topics   = slug degli argomenti scelti, separati da virgola (i gruppi includono i figli)
   - format   = video | article | podcast | thread | release
   - sources  = id delle fonti seguite, separati da virgola
   - mix      = 1: i formati si alternano (ogni pagina ha una quota per formato, vedi MIX) invece dell'ordine cronologico puro
   - lang     = it | en: lingua dell'utente; titoli e anteprime scritti in altre lingue arrivano tradotti (campo "tr")
   - cursor   = dove riprendere: "ISO~id" (cronologico) o "m.<...>" (alternato, un punto per ogni formato)
   - limit    = quanti elementi (default 20, massimo 40)
*/

type Fmt = Exclude<Format, "all">;

// Quota di ogni formato in una pagina alternata (su 20): gli articoli restano la maggioranza.
// "offset" sfalsa i formati, così due formati rari non finiscono uno attaccato all'altro.
const MIX: { fmt: Fmt; share: number; offset: number }[] = [
  { fmt: "article", share: 9, offset: 0.2 },
  { fmt: "video", share: 4, offset: 0.55 },
  { fmt: "podcast", share: 3, offset: 0.8 },
  { fmt: "release", share: 2, offset: 0.35 },
  { fmt: "thread", share: 2, offset: 0.95 },
];

const SLUG = /^[a-z0-9-]{1,60}$/;

// l'albero degli argomenti cambia di rado: lo teniamo in memoria 10 minuti
let treeCache: { at: number; nodes: Pick<TopicNode, "slug" | "parent">[] } | null = null;

async function topicTree(db: Db) {
  if (treeCache && Date.now() - treeCache.at < 10 * 60_000) return treeCache.nodes;
  const { data } = await db.from("topics").select("slug, parent_slug");
  const nodes = (data ?? []).map((t) => ({ slug: t.slug as string, parent: (t.parent_slug as string | null) ?? null }));
  if (nodes.length) treeCache = { at: Date.now(), nodes };
  return nodes;
}

function list(value: string | null, test: RegExp, max: number) {
  if (!value) return [];
  return value
    .split(",")
    .map((s) => s.trim())
    .filter((s) => test.test(s))
    .slice(0, max);
}

const keyOf = (r: ItemRow) => `${new Date(r.published_at).toISOString()}~${r.id}`;

type Filters = { topics: string[]; sources: string[] };

async function readRows(db: Db, f: Filters, format: Fmt | null, cursor: string | null, limit: number) {
  let query = db
    .from("items")
    .select(ITEM_COLUMNS)
    .order("published_at", { ascending: false })
    .order("id", { ascending: false })
    // rumore tecnico dei repository (tag di build, nightly, alpha): non sono release da leggere
    .not("title", "like", "ciflow/%")
    .not("title", "like", "trunk/%")
    .not("title", "ilike", "%alpha%")
    .not("title", "ilike", "%nightly%")
    .not("title", "like", "viable/%")
    .not("title", "match", "^b[0-9]+")
    .limit(limit);

  if (f.topics.length) query = query.overlaps("topics", expandTopics(f.topics, await topicTree(db)));
  if (f.sources.length) query = query.in("source_id", f.sources);
  if (format) query = query.eq("platform", FORMAT_PLATFORM[format]);
  if (cursor) {
    const [ts, id] = cursor.split("~");
    const date = new Date(ts);
    if (!Number.isNaN(date.getTime()) && UUID.test(id ?? "")) {
      const iso = date.toISOString();
      query = query.or(`published_at.lt.${iso},and(published_at.eq.${iso},id.lt.${id})`);
    }
  }
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as unknown as ItemRow[];
}

/** Pagina cronologica: i più recenti prima. */
async function chronoPage(db: Db, f: Filters, format: Fmt | null, cursor: string | null, limit: number) {
  const rows = await readRows(db, f, format, cursor, limit + 1); // uno in più: serve a sapere se c'è una pagina dopo
  const page = rows.slice(0, limit);
  const last = page[page.length - 1];
  return { rows: page, next: rows.length > limit && last ? keyOf(last) : null };
}

// cursore alternato: per ogni formato il punto da cui riprendere (assente = dall'inizio, null = finito)
type MixCursor = Partial<Record<Fmt, string | null>>;
const encodeMix = (c: MixCursor) => `m.${Buffer.from(JSON.stringify(c)).toString("base64url")}`;
function decodeMix(raw: string | null): MixCursor {
  if (!raw?.startsWith("m.")) return {};
  try {
    return JSON.parse(Buffer.from(raw.slice(2), "base64url").toString()) as MixCursor;
  } catch {
    return {};
  }
}

/** Pagina alternata: una quota per formato, poi i formati si distribuiscono lungo la pagina. */
async function mixPage(db: Db, f: Filters, rawCursor: string | null, limit: number) {
  const cursor = decodeMix(rawCursor);
  const total = MIX.reduce((s, m) => s + m.share, 0);
  const quota = (m: (typeof MIX)[number]) => Math.max(1, Math.round((m.share * limit) / total));

  // ogni formato in parallelo, con qualche riga di scorta per coprire i formati che ne hanno poche
  const fetched = await Promise.all(
    MIX.map(async (m) => {
      if (cursor[m.fmt] === null) return [];
      return readRows(db, f, m.fmt, cursor[m.fmt] ?? null, quota(m) * 2 + 1);
    }),
  );

  const taken = MIX.map((m, i) => fetched[i].slice(0, quota(m)).length);
  // posti rimasti liberi (un formato senza contenuti): li riempiono gli altri, articoli per primi
  let free = limit - taken.reduce((a, b) => a + b, 0);
  for (let i = 0; i < MIX.length && free > 0; i++) {
    const extra = Math.min(free, fetched[i].length - taken[i]);
    taken[i] += extra;
    free -= extra;
  }

  const next: MixCursor = {};
  const placed: { row: ItemRow; pos: number }[] = [];
  MIX.forEach((m, i) => {
    const rows = fetched[i].slice(0, taken[i]);
    const more = fetched[i].length > taken[i];
    const last = rows[rows.length - 1];
    next[m.fmt] = !more ? null : last ? keyOf(last) : (cursor[m.fmt] ?? undefined);
    rows.forEach((row, k) => placed.push({ row, pos: ((k + m.offset) * limit) / rows.length }));
  });
  placed.sort((a, b) => a.pos - b.pos || +new Date(b.row.published_at) - +new Date(a.row.published_at));

  const done = MIX.every((m) => next[m.fmt] === null);
  return { rows: placed.map((p) => p.row), next: done ? null : encodeMix(next) };
}

// si risponde entro ~3 secondi; le traduzioni in corso proseguono dopo la risposta (fino a ~25 s, vedi translate.ts)
export const maxDuration = 30;

export async function GET(request: Request) {
  const db = serverDb();
  if (!db) return Response.json({ error: "Database non configurato" }, { status: 503 });

  const p = new URL(request.url).searchParams;
  const limit = Math.min(40, Math.max(1, Number(p.get("limit")) || 20));
  const filters: Filters = { topics: list(p.get("topics"), SLUG, 150), sources: list(p.get("sources"), UUID, 100) };
  const rawFormat = p.get("format");
  const format = rawFormat && rawFormat in FORMAT_PLATFORM ? (rawFormat as Fmt) : null;
  const cursor = p.get("cursor");

  let result: { rows: ItemRow[]; next: string | null };
  try {
    result = !format && p.get("mix") === "1" ? await mixPage(db, filters, cursor, limit) : await chronoPage(db, filters, format, cursor, limit);
  } catch {
    return Response.json({ error: "Lettura non riuscita" }, { status: 502 });
  }

  // lo stesso link può essere stato raccolto da due fonti: se ne mostra uno solo
  const seenUrls = new Set<string>();
  const items = result.rows.filter((r) => !seenUrls.has(r.url) && seenUrls.add(r.url)).map(toItem);
  // lingua scelta dall'utente: i contenuti scritti in un'altra lingua arrivano con titolo e anteprima tradotti
  const lang = p.get("lang");
  let pending = 0;
  if (isLang(lang)) {
    // si risponde dopo pochi secondi con quello che è pronto: il resto lo completa l'app richiedendo la pagina (campo "pending")
    const { done } = await attachTranslations(db, items, lang, 3000);
    after(() => done); // le traduzioni ancora in corso finiscono e si salvano anche a risposta inviata
    pending = items.filter((i) => i.lang && i.lang !== lang && !i.tr).length;
  }
  const body: FeedPage = { items, ...(pending ? { pending } : {}), next: result.next };
  // una pagina con traduzioni mancanti non si tiene in cache: la richiesta di completamento deve arrivare al server
  return Response.json(body, {
    headers: { "Cache-Control": pending ? "no-store" : "public, s-maxage=60, stale-while-revalidate=120" },
  });
}
