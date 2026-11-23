import AuthForm from "@/components/auth/AuthForm";

export const metadata = { title: "Sign in · Raidar" };

export default function Accedi() {
  return <AuthForm mode="login" />;
}
