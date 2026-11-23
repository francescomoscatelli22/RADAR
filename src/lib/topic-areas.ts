/*
  Aree della schermata "I tuoi interessi": come raggruppare gli argomenti sullo schermo.
  È solo una vista: gli argomenti veri (slug, albero, parole chiave) stanno nel database.
  Un argomento che non compare qui (per esempio uno aggiunto dopo) finisce nell'area "more", così non si perde.
  I nomi delle aree sono in lib/i18n.ts (topics.areas).
  L'ordine è per importanza: prima l'AI generativa (la priorità di Raidar), poi strumenti, tecnologia, lavoro, società.
*/

export type AreaKey =
  | "imagesDesign" | "videoFilm" | "audioWriting"
  | "everydayTools" | "buildAutomate"
  | "models" | "agentsRobots" | "research" | "infra"
  | "businessFinance" | "educationWork" | "healthScience" | "mediaCulture" | "industryMobility" | "energyClimate"
  | "lawGov" | "ethicsRisks" | "rulesRights" | "regions"
  | "more";

export const AREAS: { key: Exclude<AreaKey, "more">; slugs: string[] }[] = [
  { key: "imagesDesign", slugs: ["ai-immagini", "ai-ui-ux", "ai-grafica-brand", "ai-fotografia", "ai-illustrazione", "ai-moda", "ai-architettura"] },
  { key: "videoFilm", slugs: ["ai-video", "ai-3d", "ai-animazione", "ai-cinema", "ai-videogiochi"] },
  { key: "audioWriting", slugs: ["ai-audio-musica", "ai-voce", "ai-testo", "ai-editoria", "ai-pubblicita"] },
  { key: "everydayTools", slugs: ["ai-prompt", "ai-produttivita", "ai-plugin", "ai-workflow"] },
  { key: "buildAutomate", slugs: ["ai-coding", "ai-nocode", "ai-automazione", "ai-api"] },
  { key: "models", slugs: ["ai-ml", "ai-deep-learning", "ai-llm", "ai-visione", "ai-nlp", "ai-parlato", "ai-rl", "ai-multimodale", "ai-diffusione", "ai-open-source"] },
  { key: "agentsRobots", slugs: ["ai-agenti", "ai-robotica", "ai-edge", "ai-rag"] },
  { key: "research", slugs: ["ai-ricerca", "ai-benchmark", "ai-interpretabilita", "ai-sicurezza-ai", "ai-quantum"] },
  { key: "infra", slugs: ["ai-chip", "ai-datacenter", "ai-dati", "ai-mlops"] },
  { key: "businessFinance", slugs: ["ai-finanza", "ai-assicurazioni", "ai-startup", "ai-pmi", "ai-marketing", "ai-clienti", "ai-retail", "ai-immobiliare"] },
  { key: "educationWork", slugs: ["ai-istruzione", "ai-lavoro-hr", "ai-competenze", "ai-impatto-lavoro"] },
  { key: "healthScience", slugs: ["ai-sanita", "ai-biotech", "ai-scienza", "ai-spazio"] },
  { key: "mediaCulture", slugs: ["ai-giornalismo", "ai-cultura", "ai-sport", "ai-turismo"] },
  { key: "industryMobility", slugs: ["ai-industria", "ai-auto", "ai-logistica", "ai-telecom"] },
  { key: "energyClimate", slugs: ["ai-energia", "ai-clima", "ai-agricoltura", "ai-sostenibilita"] },
  { key: "lawGov", slugs: ["ai-pa", "ai-diritto", "ai-difesa", "ai-cybersecurity"] },
  { key: "ethicsRisks", slugs: ["ai-etica", "ai-bias", "ai-rischi", "ai-agi", "ai-deepfake", "ai-accessibilita"] },
  { key: "rulesRights", slugs: ["ai-regolamentazione", "ai-copyright", "ai-privacy", "ai-geopolitica"] },
  { key: "regions", slugs: ["ai-italia", "ai-europa", "ai-usa", "ai-cina"] },
];

/**
 * Le aree in cui l'utente ha scelto almeno un argomento (anche solo perché è scelto il gruppo intero del database).
 * `nodes` = l'albero degli argomenti da /api/topics. Serve a mostrare nello step successivo le fonti giuste.
 */
export function areasChosen(selected: string[], nodes: { slug: string; parent: string | null }[]): AreaKey[] {
  const on = new Set(selected);
  const parentOf = new Map(nodes.map((n) => [n.slug, n.parent]));
  const isOn = (slug: string) => {
    const p = parentOf.get(slug);
    return on.has(slug) || (p != null && on.has(p));
  };
  return AREAS.filter((a) => a.slugs.some(isOn)).map((a) => a.key);
}
