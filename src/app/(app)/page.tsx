// Il feed è in rifacimento (23/11/2026): per ora la home mostra solo "Work in progress".
// I vecchi componenti (components/feed, nav, follow, saved) restano nel progetto ma non sono più usati da qui.
export default function Home() {
  return (
    <div className="grid min-h-dvh place-items-center px-6">
      <h1 className="text-center font-title text-[clamp(34px,11vw,56px)] font-black leading-[1.05] tracking-tight">Work in progress</h1>
    </div>
  );
}
