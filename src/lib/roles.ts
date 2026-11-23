/*
  "Chi sei": il tipo di persona che usa Raidar. È un dato a parte (salvato nell'archivio come `role`):
  NON precompila né cambia gli argomenti scelti. Servirà a capire chi usa l'app.
  I nomi sono in lib/i18n.ts (topics.roles); l'ordine è per importanza, con i ruoli dell'AI generativa in cima.
*/

export const ROLES = [
  "creative", "designer", "artist", "filmmaker", "musician", "game", "architect",
  "student", "beginner", "developer", "engineer", "researcher",
  "entrepreneur", "marketer", "writer", "teacher",
  "health", "finance", "lawyer", "enthusiast",
] as const;

export type Role = (typeof ROLES)[number];
