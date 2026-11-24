// Il feed è in rifacimento (23/11/2026): per ora la home mostra solo "Work in progress",
// con le stesse animazioni di Accedi e Registrati (vedi components/home/WorkInProgress.tsx).
// I vecchi componenti (components/feed, nav, follow, saved) restano nel progetto ma non sono più usati da qui.
import WorkInProgress from "@/components/home/WorkInProgress";

export default function Home() {
  return <WorkInProgress />;
}
