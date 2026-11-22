import Link from "next/link";
import Icon from "@/components/ui/Icon";
import RadarMini from "@/components/ui/RadarMini";
import Wordmark from "@/components/ui/Wordmark";

/*
  Testata fissa: logo RAIDAR con il puntino "live" e il collegamento al profilo.
  Altezza fissa 56 px (+ margine di sicurezza dell'iPhone): le barre dei filtri si appoggiano sotto.
*/
export default function AppHeader() {
  return (
    <header
      className="sticky top-0 z-30 border-b border-cream/15 bg-bg"
      style={{ paddingTop: "var(--safe-top)", viewTransitionName: "app-header" }}
    >
      {/* scala graduata sul bordo basso (assoluta: non cambia l'altezza della testata) */}
      <span aria-hidden="true" className="ruler absolute inset-x-0 bottom-0 text-cream/20" />
      <div className="mx-auto flex h-14 max-w-[640px] items-center justify-between px-4">
        <Link href="/" aria-label="Raidar, vai a Per te" className="flex items-center gap-2.5">
          <RadarMini size={24} className="text-signal" />
          <Wordmark className="text-lg" />
        </Link>
        <Link
          href="/profilo"
          transitionTypes={["nav-forward"]}
          aria-label="Profilo e impostazioni"
          className="-mr-2 grid size-11 place-items-center rounded-full text-cream-2 transition-colors duration-150 active:bg-surface-2 motion-reduce:transition-none"
        >
          <Icon name="user" size={24} />
        </Link>
      </div>
    </header>
  );
}
