/*
  Le lingue di Raidar. È un elenco di dati: per aggiungerne una basta una riga qui
  (più, se serve, il suo nome per il traduttore). Nessuna dipendenza da React o Next.js.
*/

export type Lang = "it" | "en";

export const LANGUAGES: { code: Lang; label: string; name: string }[] = [
  { code: "it", label: "Italiano", name: "italian" },
  { code: "en", label: "English", name: "english" },
];

/** La lingua di base dell'app: quella che si vede finché l'utente non ne sceglie un'altra. */
export const DEFAULT_LANG: Lang = "en";

export function isLang(value: unknown): value is Lang {
  return typeof value === "string" && LANGUAGES.some((l) => l.code === value);
}

export function langLabel(code: string) {
  return LANGUAGES.find((l) => l.code === code)?.label ?? code;
}

/** Tag "BCP 47" per date e orari (Intl). */
export const LOCALE: Record<Lang, string> = { it: "it-IT", en: "en-GB" };
