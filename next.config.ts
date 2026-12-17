import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // O Next 16 bloqueia os recursos de dev (/_next/*, HMR) para qualquer host
  // que não seja localhost. Sem isso, um preview aberto por outro endereço
  // (a tailnet do farm, por exemplo) mostra o HTML mas nunca hidrata: nenhum
  // botão funciona. Lista separada por vírgula; só vale no `next dev`.
  allowedDevOrigins: process.env.NEXT_ALLOWED_DEV_ORIGINS?.split(",")
    .map((h) => h.trim())
    .filter(Boolean),
  // "/" é a landing (src/app/page.tsx). O produto, a agenda de arquivo
  // único, é servido em /app. O paywall e a sincronização continuam
  // checados no servidor, nas rotas /api.
  async rewrites() {
    return [{ source: "/app", destination: "/agenda.html" }];
  },
  // Endereços antigos, de quando o app era em português: links já mandados por e-mail
  // (/redefinir?token=..., a query segue junto) e páginas que o Google já conhece.
  async redirects() {
    return [
      { source: "/esqueci", destination: "/forgot-password", permanent: true },
      { source: "/redefinir", destination: "/reset-password", permanent: true },
      { source: "/termos", destination: "/terms", permanent: true },
      { source: "/privacidade", destination: "/privacy", permanent: true },
    ];
  },
};

export default nextConfig;
