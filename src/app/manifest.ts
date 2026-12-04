import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SigmaIMDb — Catálogo de Películas y Series",
    short_name: "SigmaIMDb",
    description:
      "Explora películas, series, anime, tráilers oficiales y calificaciones de IMDb en una app cinematográfica oscura.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "portrait-primary",
    background_color: "#07070b",
    theme_color: "#07070b",
    categories: ["entertainment", "movies", "tv"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Películas",
        short_name: "Películas",
        url: "/?tab=movie",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Series",
        short_name: "Series",
        url: "/?tab=tv",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Mi Lista",
        short_name: "Mi Lista",
        url: "/?tab=watchlist",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
    ],
  };
}
