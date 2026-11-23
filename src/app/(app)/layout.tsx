/*
  Cornice dell'app vera e propria. Il 23/11/2026 il feed è stato svuotato ("Work in progress"):
  per ora niente testata e niente schede in basso. AppHeader, BottomNav e Toaster restano in components/
  e si rimettono qui quando il feed nuovo è pronto.
  Le pagine di accesso e di scelta degli argomenti stanno fuori da questo gruppo.
*/
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto w-full max-w-[640px] flex-1">{children}</main>;
}
