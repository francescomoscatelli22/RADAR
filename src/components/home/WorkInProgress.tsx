"use client";

import { motion } from "motion/react";
import { AuthHeader, CodeBackdrop, RadarBackdrop, useVariants } from "@/components/auth/shared";
import { useT } from "@/lib/store";

/*
  Home provvisoria (il feed è in rifacimento). Riusa le stesse animazioni di Accedi e Registrati:
  codice che scorre, radar con lancetta e puntini, titolo con l'onda di colore, frase che si scrive, adesivo.
*/
export default function WorkInProgress() {
  const t = useT();
  const v = useVariants();
  const c = t.wip;
  return (
    <motion.div
      initial="hidden"
      animate="show"
      variants={v.group}
      className="relative mx-auto flex min-h-dvh w-full max-w-[480px] flex-col justify-center overflow-hidden px-4"
      style={{ paddingTop: "calc(var(--safe-top) + 12px)", paddingBottom: "calc(var(--safe-bottom) + 12px)" }}
    >
      <CodeBackdrop reduce={Boolean(v.reduce)} />
      {/* il radar sta dentro lo stesso riquadro del titolo, così gli resta dietro come in Accedi */}
      <div className="relative">
        <RadarBackdrop still={Boolean(v.reduce)} />
        <AuthHeader eyebrow={c.eyebrow} title={c.title} accent={c.accent} sticker={c.sticker} />
      </div>
    </motion.div>
  );
}
