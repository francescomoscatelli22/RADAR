"use client";

import Link from "next/link";
import Icon from "@/components/ui/Icon";
import RadarLogo from "@/components/ui/RadarLogo";
import Wordmark from "@/components/ui/Wordmark";
import { useT } from "@/lib/store";

/*
  Testata fissa: logo RAIDAR (radar della schermata iniziale) e il collegamento al profilo.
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
        <Link href="/" aria-label={t.home} className="flex items-center gap-2.5">
          <RadarLogo size={30} />
          <Wordmark className="text-lg" />
        </Link>
        <Link
          href="/profilo"
          transitionTypes={["nav-forward"]}
          aria-label={t.profile}
          className="-mr-2 grid size-11 place-items-center rounded-full text-cream-2 transition-colors duration-150 active:bg-surface-2 motion-reduce:transition-none"
        >
          <Icon name="user" size={24} />
        </Link>
      </div>
    </header>
  );
}
