"use client";

import Link from "next/link";
import RadarLogo from "@/components/ui/RadarLogo";
import Wordmark from "@/components/ui/Wordmark";
import { useT } from "@/lib/store";

/*
  Testata fissa: logo RAIDAR (radar della schermata iniziale). Il profilo sta nella barra in basso.
  Altezza fissa 56 px (+ margine di sicurezza dell'iPhone): le barre dei filtri si appoggiano sotto.
*/
export default function AppHeader() {
  const t = useT().nav;
  return (
    <header
      className="sticky top-0 z-30 border-b border-cream/15 bg-bg"
      style={{ paddingTop: "var(--safe-top)", viewTransitionName: "app-header" }}
    >
      {/* scala graduata sul bordo basso (assoluta: non cambia l'altezza della testata) */}
      <span aria-hidden="true" className="ruler absolute inset-x-0 bottom-0 text-cream/20" />
      <div className="mx-auto flex h-14 max-w-[640px] items-center justify-between px-4">
        <Link href="/" aria-label={t.home} className="flex min-h-11 items-center gap-2.5">
          <RadarLogo size={30} />
          <Wordmark className="text-lg" />
        </Link>
      </div>
    </header>
  );
}
