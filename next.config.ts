import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Gera .next/standalone para a imagem de produção (a infra não precisa mais acrescentar esta linha).
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  // Em desenvolvimento a API roda em outra porta; o proxy mantém a mesma origem
  // (necessária ao cookie SameSite=Strict). Em produção quem faz isso é o proxy HTTPS.
  // O service worker nunca fica em cache longo: a nova versão é buscada a cada abertura (HU-22, FR-021).
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
      { source: "/sonda.txt", headers: [{ key: "Cache-Control", value: "no-store" }] },
      // Página pública do projeto 3D (HU-28, FR-014): o endereço leva o token, então nada de cache, indexação nem referenciador.
      {
        source: "/3d/:token",
        headers: [
          { key: "Cache-Control", value: "no-store" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
      // Site institucional (HU-24, FR-016): só a raiz, para não mexer no sistema.
      {
        source: "/",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
  async rewrites() {
    if (process.env.NODE_ENV !== "development") return [];
    const api = process.env.API_URL ?? "http://localhost:8080";
    return [{ source: "/api/:path*", destination: `${api}/api/:path*` }];
  },
};

export default nextConfig;
