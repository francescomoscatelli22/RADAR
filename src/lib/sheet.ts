"use client";

import { useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import type { FeedItem } from "@/lib/feed";
import { toast } from "@/lib/toast";
import { useT } from "@/lib/store";
import type { Result } from "@/lib/social";

/*
  Il segnale aperto nel pop-up (SignalSheet). Uno alla volta, per tutta l'app.
  Aprendolo si aggiunge un passo nella cronologia (?s=<id>): così il gesto "indietro" dell'iPhone
  e il tasto indietro del browser chiudono il pop-up e si torna al feed nello stesso punto.
*/

export type Open = { item: FeedItem; focus: "top" | "comments" };

let current: Open | null = null;
let pushed = false; // true = c'è il passo nella cronologia da togliere chiudendo
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function openSignal(item: FeedItem, focus: Open["focus"] = "top") {
  current = { item, focus };
  if (!pushed) {
    const url = new URL(window.location.href);
    url.searchParams.set("s", item.id);
    window.history.pushState(null, "", url);
    pushed = true;
  }
  emit();
}

/** Chiude dal pulsante "Indietro": si torna indietro nella cronologia (il resto lo fa onHistoryBack). */
export function closeSignal() {
  if (pushed) window.history.back();
  else dropSignal();
}

/** Il passo nella cronologia è già stato tolto (gesto indietro) o si è cambiata pagina: si chiude e basta. */
export function dropSignal() {
  pushed = false;
  if (!current) return;
  current = null;
  emit();
}

export function useOpenSignal() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
    () => current,
    () => null,
  );
}

/** Risposta a un'azione social: se serve l'account propone "Accedi", altrimenti spiega cosa è andato storto. */
export function useSocialFeedback() {
  const router = useRouter();
  const t = useT().social;
  return (r: Result, kind: "like" | "comment" | "repost") => {
    if (r === "auth") toast(t.needAccount[kind], { label: t.signIn, run: () => router.push("/accedi") });
    else if (r === "off") toast(t.off);
    else if (r === "error") toast(t.error);
  };
}
