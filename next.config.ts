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
  // A versão do Brasil fica em /br; a agenda dela é public/agenda-br.html, gerada a partir
  // de public/agenda.html pelo scripts/agenda-br.mjs (roda antes do build e do dev).
  async rewrites() {
    return [
      { source: "/app", destination: "/agenda.html" },
      { source: "/br/app", destination: "/agenda-br.html" },
    ];
  },
  // Endereços antigos, de quando o app era só em português: links já mandados por e-mail
  // (/redefinir?token=..., a query segue junto) e páginas que o Google já conhece. Desde a
  // versão BR (18/12/2026) eles levam às páginas em português de /br.
  async redirects() {
    return [
      { source: "/esqueci", destination: "/br/esqueci-a-senha", permanent: false },
      { source: "/redefinir", destination: "/br/nova-senha", permanent: false },
      { source: "/termos", destination: "/br/termos", permanent: false },
      { source: "/privacidade", destination: "/br/privacidade", permanent: false },
      { source: "/br/pricing", destination: "/br/precos", permanent: false },
      { source: "/br/terms", destination: "/br/termos", permanent: false },
      { source: "/br/privacy", destination: "/br/privacidade", permanent: false },
    ];
  },
};

export default nextConfig;
