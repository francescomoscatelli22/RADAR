import { useMemo, useSyncExternalStore } from "react";
import type { Lang } from "@/lib/languages";
import { useLang } from "@/lib/store";
import { topicLabel } from "@/lib/topic-labels";

/*
  Notizie di ESEMPIO per la schermata iniziale (decorative, non vere).
  Nel feed vero arriveranno dal raccoglitore di fonti.
  Servono alla card in evidenza. Sotto ci sono anche le categorie dei nastri.
*/

export type Item =
  | { id: string; type: "video"; tag: string; title: string }
  | { id: string; type: "post"; name: string; role: string; initials: string; body: string }
  | { id: string; type: "article"; tag: string; title: string; excerpt: string }
  | { id: string; type: "thread"; points: number; title: string }
  | { id: string; type: "release"; repo: string; version: string; notes: string[] }
  | { id: string; type: "audio"; tag: string; title: string; meta: string };

export type Type = Item["type"];

// Formati alternati, così due notizie di fila non sono mai dello stesso tipo.
const POOL_IT: Item[] = [
  { id: "vid-1", type: "video", tag: "YOUTUBE · LAB AI · 2 H", title: "Come funziona un modello di diffusione" },
  { id: "post-1", type: "post", name: "Marta Rossi", role: "Head of Design · Milano", initials: "MR", body: "Tre anni fa abbiamo smesso di fare roadmap trimestrali." },
  { id: "thr-1", type: "thread", points: 482, title: "Show HN: un editor di video nel browser" },
  { id: "aud-1", type: "audio", tag: "PODCAST · FUTURI SINTETICI", title: "Il futuro degli agenti: intervista ai fondatori", meta: "42 MIN · EP. 318" },
  { id: "art-1", type: "article", tag: "ARTICOLO · DESIGN BLOG · 1 H", title: "Come progettare un servizio che le persone usano davvero", excerpt: "Cinque domande da farsi prima di disegnare una schermata." },
  { id: "rel-1", type: "release", repo: "ACME/AGENT-KIT", version: "v2.4.0", notes: ["+ sub-agenti in parallelo", "+ nuovi hook pre-commit", "~ fix: memoria sessione"] },
  { id: "vid-2", type: "video", tag: "YOUTUBE · DESIGN LAB · 5 H", title: "Un logo con l'AI in 60 secondi" },
  { id: "post-2", type: "post", name: "Luca Bianchi", role: "Product · Torino", initials: "LB", body: "Ho provato 12 strumenti di AI per il design: ne uso ancora tre." },
  { id: "thr-2", type: "thread", points: 317, title: "Ask HN: come usate gli agenti AI al lavoro?" },
  { id: "aud-2", type: "audio", tag: "PODCAST · SEGNALI", title: "Immagini che si muovono: la nuova ondata", meta: "58 MIN · EP. 61" },
  { id: "art-2", type: "article", tag: "ARTICOLO · AI NEWS · 3 H", title: "Che cos'è un modello multimodale, spiegato bene", excerpt: "Testo, immagini e audio nello stesso cervello." },
  { id: "rel-2", type: "release", repo: "DIFFUSION-LAB", version: "v0.9.1", notes: ["+ supporto video", "+ modelli più piccoli", "~ fix: memoria GPU"] },
  { id: "vid-3", type: "video", tag: "YOUTUBE · DEV LAB · 1 H", title: "Agenti AI: 5 errori da evitare" },
  { id: "post-3", type: "post", name: "Giulia Verdi", role: "UX Research · Roma", initials: "GV", body: "Il miglior prompt è una buona domanda, non un trucco." },
  { id: "thr-3", type: "thread", points: 905, title: "Un nuovo modello open source per le immagini" },
  { id: "aud-3", type: "audio", tag: "PODCAST · FUTURI SINTETICI", title: "Etica e AI: chi decide le regole?", meta: "36 MIN · EP. 322" },
  { id: "art-3", type: "article", tag: "ARTICOLO · ETICA · 6 H", title: "AI generativa e copyright: cosa sta cambiando", excerpt: "Le regole nuove, caso per caso." },
];

const POOL_EN: Item[] = [
  { id: "vid-1", type: "video", tag: "YOUTUBE · AI LAB · 2 H", title: "How a diffusion model works" },
  { id: "post-1", type: "post", name: "Marta Rossi", role: "Head of Design · Milan", initials: "MR", body: "Three years ago we stopped doing quarterly roadmaps." },
  { id: "thr-1", type: "thread", points: 482, title: "Show HN: a video editor in the browser" },
  { id: "aud-1", type: "audio", tag: "PODCAST · SYNTHETIC FUTURES", title: "The future of agents: an interview with the founders", meta: "42 MIN · EP. 318" },
  { id: "art-1", type: "article", tag: "ARTICLE · DESIGN BLOG · 1 H", title: "How to design a service people actually use", excerpt: "Five questions to ask before designing a screen." },
  { id: "rel-1", type: "release", repo: "ACME/AGENT-KIT", version: "v2.4.0", notes: ["+ parallel sub-agents", "+ new pre-commit hooks", "~ fix: session memory"] },
  { id: "vid-2", type: "video", tag: "YOUTUBE · DESIGN LAB · 5 H", title: "A logo with AI in 60 seconds" },
  { id: "post-2", type: "post", name: "Luca Bianchi", role: "Product · Turin", initials: "LB", body: "I tried 12 AI tools for design: I still use three." },
  { id: "thr-2", type: "thread", points: 317, title: "Ask HN: how do you use AI agents at work?" },
  { id: "aud-2", type: "audio", tag: "PODCAST · SIGNALS", title: "Moving images: the new wave", meta: "58 MIN · EP. 61" },
  { id: "art-2", type: "article", tag: "ARTICLE · AI NEWS · 3 H", title: "What is a multimodal model, explained well", excerpt: "Text, images and audio in the same brain." },
  { id: "rel-2", type: "release", repo: "DIFFUSION-LAB", version: "v0.9.1", notes: ["+ video support", "+ smaller models", "~ fix: GPU memory"] },
  { id: "vid-3", type: "video", tag: "YOUTUBE · DEV LAB · 1 H", title: "AI agents: 5 mistakes to avoid" },
  { id: "post-3", type: "post", name: "Giulia Verdi", role: "UX Research · Rome", initials: "GV", body: "The best prompt is a good question, not a trick." },
  { id: "thr-3", type: "thread", points: 905, title: "A new open-source model for images" },
  { id: "aud-3", type: "audio", tag: "PODCAST · SYNTHETIC FUTURES", title: "Ethics and AI: who makes the rules?", meta: "36 MIN · EP. 322" },
  { id: "art-3", type: "article", tag: "ARTICLE · ETHICS · 6 H", title: "Generative AI and copyright: what's changing", excerpt: "The new rules, case by case." },
];

/** Le notizie di esempio nella lingua dell'utente (stessi id e stesso ordine in ogni lingua). */
export function poolFor(lang: Lang): Item[] {
  return lang === "it" ? POOL_IT : POOL_EN;
}

// Categorie dei due nastri in fondo: sono TUTTI i settori dell'AI, letti dallo stesso elenco
// che usa la raccolta (scripts/seed/topics.json). Una sola fonte di verità: se aggiungi un
// settore lì, compare anche qui. Si mescolano le aree (generativa, tecnologia, settori…)
// e si dividono in due liste senza voci in comune.
import topicsData from "../../../scripts/seed/topics.json";

type SeedTopic = { slug: string; label: string; parent_slug: string | null; sort_order: number; keywords: string[] };
const ALL = topicsData as SeedTopic[];

function areaOf(t: SeedTopic): string {
  let cur = t;
  while (cur.parent_slug && cur.parent_slug !== "ai") {
    const parent = ALL.find((x) => x.slug === cur.parent_slug);
    if (!parent) break;
    cur = parent;
  }
  return cur.slug;
}

function interleavedSlugs(): string[] {
  const areas = new Map<string, string[]>();
  for (const t of [...ALL].sort((a, b) => a.sort_order - b.sort_order)) {
    if (t.slug === "ai") continue; // la radice "AI" è il tutto, non una categoria
    if (t.keywords.length === 0) continue; // i contenitori ("Dove", "Settori e applicazioni"…) non sono categorie da leggere
    const key = areaOf(t);
    areas.set(key, [...(areas.get(key) ?? []), t.slug]);
  }
  const lists = [...areas.values()];
  const out: string[] = [];
  for (let i = 0; lists.some((l) => i < l.length); i++) {
    for (const l of lists) if (i < l.length) out.push(l[i]);
  }
  return out;
}

const SLUGS = interleavedSlugs();
const DB_LABEL = new Map(ALL.map((t) => [t.slug, t.label]));

function shuffled<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Ordine dei settori per QUESTA apertura dell'app: ogni volta diverso.
// Si calcola una volta sola per apertura (così intro e splash vanno d'accordo) e la prima voce
// non è mai uguale a quella dell'apertura precedente (la ricordiamo nel browser).
let thisOpening: string[] | null = null;
function openingOrder(): string[] {
  if (thisOpening) return thisOpening;
  let list = shuffled(SLUGS);
  try {
    const last = localStorage.getItem("radar-tape-first");
    if (last && list[0] === last) list = [...list.slice(1), list[0]];
    localStorage.setItem("radar-tape-first", list[0]);
  } catch {
    // niente memoria del browser (finestra privata…): va bene lo stesso, resta mescolato
  }
  thisOpening = list;
  return list;
}

const NO_CATEGORIES: string[] = [];
const subscribe = () => () => {};

/**
 * I nomi dei settori dell'AI, nella lingua dell'utente, mescolati per questa apertura. Sul server (e nel primo disegno)
 * è vuoto: l'ordine casuale esiste solo nel browser, così non ci sono differenze tra server e browser.
 */
export function useOpeningCategories(): string[] {
  const lang = useLang();
  const slugs = useSyncExternalStore(subscribe, openingOrder, () => NO_CATEGORIES);
  return useMemo(() => slugs.map((s) => topicLabel(s, DB_LABEL.get(s) ?? s, lang)), [slugs, lang]);
}
