import Following from "@/components/follow/Following";
import PageTransition from "@/components/nav/PageTransition";

export const metadata = { title: "Following · Raidar" };

export default function Seguiti() {
  return (
    <PageTransition>
      <Following />
    </PageTransition>
  );
}
