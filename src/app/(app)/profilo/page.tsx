import { Suspense } from "react";
import Profile from "@/components/profile/Profile";
import PageTransition from "@/components/nav/PageTransition";

export const metadata = { title: "Profile · Raidar" };

// Suspense: il profilo legge la scheda da aprire dall'indirizzo (?tab=saved), che si conosce solo nel browser
export default function Profilo() {
  return (
    <PageTransition>
      <Suspense>
        <Profile />
      </Suspense>
    </PageTransition>
  );
}
