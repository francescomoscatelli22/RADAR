import Settings from "@/components/profile/Settings";
import PageTransition from "@/components/nav/PageTransition";

export const metadata = { title: "Settings · Raidar" };

export default function Impostazioni() {
  return (
    <PageTransition>
      <Settings />
    </PageTransition>
  );
}
