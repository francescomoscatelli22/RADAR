import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Raidar",
    short_name: "Raidar",
    description: "Your personal radar for catching what's new in artificial intelligence.",
    lang: "en",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    categories: ["news", "productivity"],
    background_color: "#141414",
    theme_color: "#141414",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    // scorciatoie tenendo premuta l'icona (Android/desktop)
    shortcuts: [
      { name: "Following", url: "/seguiti" },
      { name: "Saved", url: "/salvati" },
    ],
  };
}
