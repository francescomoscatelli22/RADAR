import SignupWizard from "@/components/auth/SignupWizard";

export const metadata = { title: "Sign up · Raidar" };

// Registrazione a step (una domanda per schermata).
export default function Registrati() {
  return <SignupWizard />;
}
