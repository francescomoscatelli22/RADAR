import "server-only";
import type { Db } from "./items";

/*
  Il "radar del giorno": una catena di due IA, una volta al giorno e uguale per tutti.
   1. Codice normale: sceglie ~40 candidati delle ultime 24 ore (precedenza all'AI generativa, formati misti).
   2. Modello di testo (Gemma 4 su Cloudflare): sceglie 5 segnali e scrive il copione in inglese e in italiano,
      usando SOLO i segnali ricevuti. Il copione si controlla (numeri inventati = si riscrive).
   3. Modello vocale (Deepgram Aura 2 su Cloudflare): legge il copione inglese e restituisce un MP3.
      Non esiste una voce italiana gratuita su Cloudflare: l'audio è in inglese, il testo anche in italiano.
  Tutto si salva nello spazio file di Supabase (bucket pubblico "recaps"): AAAA-MM-GG.json + AAAA-MM-GG.mp3.
  Costo: ~30 neuroni per il testo + ~3.000 per la voce, su 10.000 gratuiti al giorno (condivisi con le traduzioni).
*/

export const TEXT_MODEL = "@cf/google/gemma-4-26b-a4b-it";
export const VOICE_MODEL = "@cf/deepgram/aura-2-en";
const BUCKET = "recaps";
const KEEP_DAYS = 30;
const LOCK_STALE_MS = 10 * 60_000; // un lucchetto più vecchio di così è di una generazione andata male

export type StoredRecap = {
  date: string;
  generatedAt: string;
  picks: string[];
  script: { en: string; it: string };
  audio: string;
  models: { text: string; voice: string };
};

const configured = () => Boolean(process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN);

/** Giorno di oggi a Roma, "AAAA-MM-GG". */
export function romeDay(d = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

export function audioUrl(db: Db, path: string) {
  return db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

async function readJson(db: Db, path: string): Promise<StoredRecap | null> {
  const { data } = await db.storage.from(BUCKET).download(path);
  if (!data) return null;
  try {
    return JSON.parse(await data.text()) as StoredRecap;
  } catch {
    return null;
  }
}

/** Il riepilogo di oggi se c'è, altrimenti il più recente (es. quello di ieri mentre si prepara il nuovo). */
export async function latestRecap(db: Db, today: string): Promise<StoredRecap | null> {
  const todays = await readJson(db, `${today}.json`);
  if (todays) return todays;
  const { data } = await db.storage.from(BUCKET).list("", { limit: 10, sortBy: { column: "name", order: "desc" } });
  const last = (data ?? []).find((f) => f.name.endsWith(".json"));
  return last ? readJson(db, last.name) : null;
}

// ——— 1. candidati ———

type Row = {
  id: string;
  platform: string;
  title: string;
  summary: string;
  url: string;
  topics: string[];
  meta: { points?: number } | null;
  sources: { name: string } | { name: string }[] | null;
};

const NOISE = /alpha|nightly|^b\d+|ciflow\/|trunk\/|viable\//i;
// quanti candidati per formato: il modello ne sceglie 5 fra questi
const QUOTA: Record<string, number> = { article: 24, youtube: 6, github: 4, podcast: 3, hn: 4 };
async function candidates(db: Db) {
  const since = new Date(Date.now() - 24 * 3600e3).toISOString();
  // gli argomenti di AI generativa: il gruppo e i suoi figli, letti dal database
  const { data: gen } = await db.from("topics").select("slug").or("slug.eq.ai-generativa,parent_slug.eq.ai-generativa");
  const generative = new Set((gen ?? []).map((t) => t.slug as string));
  const GENERATIVE = (topics: string[]) => topics.some((t) => generative.has(t));
  const { data, error } = await db
    .from("items")
    .select("id, platform, title, summary, url, topics, meta, sources(name)")
    .gte("published_at", since)
    .order("published_at", { ascending: false })
    .limit(800);
  if (error) throw error;
  const rows = (data ?? []) as unknown as Row[];
  const source = (r: Row) => (Array.isArray(r.sources) ? r.sources[0]?.name : r.sources?.name) ?? "";

  // prima l'AI generativa, poi il resto; le discussioni per punti su Hacker News
  const score = (r: Row) => (GENERATIVE(r.topics) ? 1000 : 0) + (r.platform === "hn" ? (r.meta?.points ?? 0) : 0);
  const ordered = rows.map((r, i) => ({ r, i })).sort((a, b) => score(b.r) - score(a.r) || a.i - b.i);

  const left = { ...QUOTA };
  const perSource = new Map<string, number>();
  const seen = new Set<string>();
  const out: { id: string; platform: string; source: string; title: string; summary: string }[] = [];
  for (const { r } of ordered) {
    const s = source(r);
    const key = r.title.toLowerCase().replace(/\W+/g, " ").trim();
    if (!left[r.platform] || NOISE.test(r.title) || seen.has(r.url) || seen.has(key)) continue;
    if ((perSource.get(s) ?? 0) >= (r.platform === "github" ? 1 : 2)) continue;
    left[r.platform]--;
    perSource.set(s, (perSource.get(s) ?? 0) + 1);
    seen.add(r.url).add(key);
    out.push({ id: r.id, platform: r.platform, source: s, title: r.title, summary: (r.summary ?? "").replace(/\s+/g, " ").slice(0, 240) });
  }
  return out;
}

// ——— 2. copione ———

const KIND: Record<string, string> = { article: "article", youtube: "video", github: "software release", podcast: "podcast", hn: "Hacker News discussion" };

const SYSTEM = `You are the editor of RAIDAR, an app that tracks news about artificial intelligence, with a focus on generative AI.
Write today's audio briefing. Rules:
- Use ONLY the signals listed by the user. Never add facts, numbers, names or dates that are not in them. If a signal is unclear, skip it.
- Choose the 5 most important and varied signals (prefer generative AI, new models and tools, big company moves; avoid two signals about the same story).
- Write a spoken script in English of 150-190 words: the greeting "This is your RAIDAR for today.", one or two sentences per signal saying which source reported it (for Hacker News say it is being discussed on Hacker News), then the closing "That's all from RAIDAR. See you tomorrow." Plain sentences, no lists, no markdown, no emojis, no URLs. Write numbers with digits.
- Then write the same script in natural Italian (same content, same order; greeting "Questo è il tuo RAIDAR di oggi.", closing "È tutto da RAIDAR. A domani.").
Reply with JSON only: {"picks":[numbers of the chosen signals, in the order of the script],"en":"...","it":"..."}`;

async function runModel(model: string, body: unknown, signal: AbortSignal) {
  return fetch(`https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/ai/run/${model}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
}

type Script = { picks: number[]; en: string; it: string };

/** Controlli sul copione: scelte valide, lunghezza giusta, nessun numero che non stia nei segnali scelti. */
export function checkScript(raw: string, cands: { title: string; summary: string }[]): Script | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw.replace(/^[^{]*/, "").replace(/[^}]*$/, ""));
  } catch {
    return null;
  }
  const p = parsed as Partial<Script>;
  if (!Array.isArray(p.picks) || typeof p.en !== "string" || typeof p.it !== "string") return null;
  const picks = [...new Set(p.picks)].filter((n) => Number.isInteger(n) && n >= 0 && n < cands.length);
  if (picks.length < 3 || picks.length > 7) return null;
  const en = p.en.trim();
  const it = p.it.trim();
  if (en.length < 300 || en.length > 2000 || it.length < 300 || it.length > 2400) return null;
  // allucinazioni: ogni numero del copione deve comparire nel testo dei segnali scelti
  const source = picks.map((i) => `${cands[i].title} ${cands[i].summary}`).join(" ").replace(/[.,](?=\d)/g, "");
  const numbers = `${en} ${it}`.match(/\d[\d.,]*\d|\d/g) ?? [];
  if (numbers.some((n) => !source.includes(n.replace(/[.,](?=\d)/g, "")))) return null;
  return { picks, en, it };
}

async function writeScript(cands: Awaited<ReturnType<typeof candidates>>, signal: AbortSignal): Promise<Script | null> {
  const list = cands.map((c, i) => `[${i}] (${KIND[c.platform] ?? c.platform}) ${c.source} — ${c.title}\n${c.summary}`).join("\n\n");
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await runModel(
      TEXT_MODEL,
      {
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: list },
        ],
        max_tokens: 1500,
        temperature: 0.4,
        chat_template_kwargs: { enable_thinking: false },
      },
      signal,
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { result?: { choices?: { message?: { content?: string | null } }[]; response?: string } };
    const text = json.result?.choices?.[0]?.message?.content ?? json.result?.response ?? "";
    const script = checkScript(text, cands);
    if (script) return script;
  }
  return null;
}

// ——— 3. voce ———

async function speak(text: string, signal: AbortSignal): Promise<ArrayBuffer | null> {
  const res = await runModel(VOICE_MODEL, { text }, signal);
  if (!res.ok || !String(res.headers.get("content-type")).includes("audio")) return null;
  const audio = await res.arrayBuffer();
  return audio.byteLength > 10_000 ? audio : null;
}

// ——— tutto insieme ———

async function ensureBucket(db: Db) {
  const { data } = await db.storage.getBucket(BUCKET);
  if (!data) await db.storage.createBucket(BUCKET, { public: true });
}

/** Prende il lucchetto del giorno: solo una richiesta alla volta genera (le altre vedono "in preparazione"). */
async function lock(db: Db, day: string) {
  const path = `${day}.lock`;
  const store = db.storage.from(BUCKET);
  const take = () => store.upload(path, new Blob([new Date().toISOString()]), { upsert: false, contentType: "text/plain" });
  if (!(await take()).error) return true;
  const { data } = await store.list("", { search: path });
  const created = data?.find((f) => f.name === path)?.created_at;
  if (created && Date.now() - new Date(created).getTime() < LOCK_STALE_MS) return false;
  await store.remove([path]);
  return !(await take()).error;
}

async function cleanup(db: Db, day: string) {
  const store = db.storage.from(BUCKET);
  const { data } = await store.list("", { limit: 200 });
  const oldest = romeDay(new Date(new Date(`${day}T12:00:00Z`).getTime() - KEEP_DAYS * 86400e3));
  const old = (data ?? []).map((f) => f.name).filter((n) => n.slice(0, 10) < oldest);
  if (old.length) await store.remove(old);
}

const fail = (why: string) => console.error(`[recap] non preparato: ${why}`);

/** Prepara il riepilogo del giorno, se manca. Non lancia mai errori: al massimo non succede niente. */
export async function generateRecap(db: Db, day: string): Promise<void> {
  if (!configured()) return;
  try {
    await ensureBucket(db);
    if (await readJson(db, `${day}.json`)) return;
    if (!(await lock(db, day))) return;
    const store = db.storage.from(BUCKET);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 90_000);
    try {
      const cands = await candidates(db);
      if (cands.length < 5) return fail(`solo ${cands.length} candidati`);
      const script = await writeScript(cands, ctrl.signal);
      if (!script) return fail("copione non valido o modello di testo non disponibile");
      const audio = await speak(script.en, ctrl.signal);
      if (!audio) return fail("voce non disponibile");
      const audioPath = `${day}.mp3`;
      const up = await store.upload(audioPath, new Blob([audio], { type: "audio/mpeg" }), { upsert: true, contentType: "audio/mpeg", cacheControl: "31536000" });
      if (up.error) return fail(`audio non salvato: ${up.error.message}`);
      const recap: StoredRecap = {
        date: day,
        generatedAt: new Date().toISOString(),
        picks: script.picks.map((i) => cands[i].id),
        script: { en: script.en, it: script.it },
        audio: audioPath,
        models: { text: TEXT_MODEL, voice: VOICE_MODEL },
      };
      // il file .json si scrive per ultimo: se c'è, il riepilogo è completo
      await store.upload(`${day}.json`, new Blob([JSON.stringify(recap)], { type: "application/json" }), { upsert: true, contentType: "application/json", cacheControl: "300" });
      await cleanup(db, day);
    } finally {
      clearTimeout(timer);
      await store.remove([`${day}.lock`]);
    }
  } catch (e) {
    // rete, limite giornaliero finito o servizio fermo: si riprova alla prossima apertura dell'app
    fail(e instanceof Error ? e.message : String(e));
  }
}
