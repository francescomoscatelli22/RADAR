import type { FeedItem } from "@/lib/feed";

/** Il "radar del giorno" come arriva all'app da /api/recap. */
export type Recap = {
  /** giorno del riepilogo, ora di Roma ("2026-12-08") */
  date: string;
  /** copione nella lingua dell'utente (l'audio è sempre in inglese) */
  text: string;
  audioUrl: string;
  audioLang: "en";
  /** i segnali citati, nell'ordine del copione */
  items: FeedItem[];
  models: { text: string; voice: string };
};

export type RecapResponse = {
  recap: Recap | null;
  /** true = quello di oggi è in preparazione: l'app richiede tra qualche secondo */
  pending: boolean;
};
