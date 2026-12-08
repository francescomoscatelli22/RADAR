import { after } from "next/server";
import { serverDb } from "@/lib/server/db";
import { itemsById } from "@/lib/server/items";
import { attachTranslations } from "@/lib/server/translate";
import { audioUrl, generateRecap, latestRecap, romeDay } from "@/lib/server/recap";
import { isLang } from "@/lib/languages";
import type { RecapResponse } from "@/lib/recap";

/*
  Il "radar del giorno" (vedi src/lib/server/recap.ts).
  Parametro: lang = it | en (lingua del testo; l'audio è in inglese).
  Se quello di oggi manca si restituisce il più recente con pending: true, e lo si prepara dopo la risposta.
*/

// testo (~7 s) + voce (~5 s) + salvataggio, con margine
export const maxDuration = 120;

export async function GET(request: Request) {
  const db = serverDb();
  if (!db) return Response.json({ error: "Database non configurato" }, { status: 503 });
  const rawLang = new URL(request.url).searchParams.get("lang");
  const lang = isLang(rawLang) ? rawLang : "en";

  const today = romeDay();
  const stored = await latestRecap(db, today);
  const pending = stored?.date !== today && Boolean(process.env.CLOUDFLARE_API_TOKEN);
  if (pending) after(() => generateRecap(db, today));

  let body: RecapResponse = { recap: null, pending };
  let untranslated = false;
  if (stored) {
    const items = await itemsById(db, stored.picks);
    const { done } = await attachTranslations(db, items, lang, 2500);
    after(() => done);
    untranslated = items.some((i) => i.lang && i.lang !== lang && !i.tr);
    body = {
      pending,
      recap: {
        date: stored.date,
        text: lang === "it" ? stored.script.it : stored.script.en,
        audioUrl: audioUrl(db, stored.audio),
        audioLang: "en",
        items,
        models: stored.models,
      },
    };
  }
  return Response.json(body, { headers: { "Cache-Control": pending || untranslated ? "no-store" : "public, s-maxage=300, stale-while-revalidate=600" } });
}
