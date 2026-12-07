import { redirect } from "next/navigation";

// I Salvati ora sono una scheda del profilo: il vecchio indirizzo porta lì.
export default function Salvati() {
  redirect("/profilo?tab=saved");
}
