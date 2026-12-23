import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Gera .next/standalone para a imagem de produção (a infra não precisa mais acrescentar esta linha).
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  // Em desenvolvimento a API roda em outra porta; o proxy mantém a mesma origem
  // (necessária ao cookie SameSite=Strict). Em produção quem faz isso é o proxy HTTPS.
  async rewrites() {
    if (process.env.NODE_ENV !== "development") return [];
    const api = process.env.API_URL ?? "http://localhost:8080";
    return [{ source: "/api/:path*", destination: `${api}/api/:path*` }];
  },
};

export default nextConfig;
