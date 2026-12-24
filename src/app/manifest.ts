import type { MetadataRoute } from "next";

/** Manifesto do app instalável (HU-22, FR-001): nome, cor índigo, abertura em /sistema e ícones da logo oficial. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Arte Vidros",
    short_name: "Arte Vidros",
    description: "Orçamentos, clientes e obras da Arte Vidros, também sem conexão",
    lang: "pt-BR",
    start_url: "/sistema",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#100072",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
