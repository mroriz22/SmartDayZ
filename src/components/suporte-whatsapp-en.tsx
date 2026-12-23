"use client";

import { usePathname } from "next/navigation";
import { linkSuporte } from "@/factory/SuporteWhatsApp";
import { linguaDoCaminho } from "@/lib/lingua";

/**
 * Botão de suporte no WhatsApp das duas versões: em inglês e, nas páginas de /br, em português.
 * O da fábrica (src/factory, protegido) não sabe da versão BR; este usa o mesmo número e aparece
 * nas mesmas telas em que a pessoa costuma travar.
 */
const NOMES_DE_TELA: Record<string, string> = {
  "/pricing": "Pricing",
  "/paywall": "Plan notice",
  "/login": "Sign in",
  "/forgot-password": "Forgot password",
  "/reset-password": "New password",
  "/br/precos": "Preços",
  "/br/login": "Entrar",
  "/br/esqueci-a-senha": "Esqueci a senha",
  "/br/nova-senha": "Senha nova",
};
const TELAS_CRITICAS = Object.keys(NOMES_DE_TELA);

const TEXTO = {
  en: {
    oi: (produto: string) => `Hi! I need help with ${produto}.`,
    pagina: "Page",
    duvida: "My question: ",
    menu: "Contact support",
    rotulo: "Talk to support on WhatsApp",
    botao: "Support",
  },
  pt: {
    oi: (produto: string) => `Oi! Preciso de ajuda com o ${produto}.`,
    pagina: "Página",
    duvida: "Minha dúvida: ",
    menu: "Falar com o suporte",
    rotulo: "Falar com o suporte no WhatsApp",
    botao: "Suporte",
  },
};

export function SuporteWhatsAppEn({
  produto,
  variante = "auto",
  className,
}: {
  produto: string;
  /** "auto": bolinha só nas telas onde a pessoa trava; "menu": link simples, sempre. */
  variante?: "auto" | "menu";
  className?: string;
}) {
  const pathname = usePathname() ?? "/";
  const x = TEXTO[linguaDoCaminho(pathname)];
  const mensagem = [
    x.oi(produto),
    `${x.pagina}: ${NOMES_DE_TELA[pathname] ?? pathname}`,
    "",
    x.duvida,
  ].join("\n");

  if (variante === "menu") {
    return (
      <a href={linkSuporte(mensagem)} target="_blank" rel="noopener noreferrer" className={className} data-suporte="menu">
        {x.menu}
      </a>
    );
  }
  if (!TELAS_CRITICAS.includes(pathname)) return null;

  return (
    <a
      href={linkSuporte(mensagem)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={x.rotulo}
      title={x.rotulo}
      data-suporte="flutuante"
      style={{
        position: "fixed",
        right: "max(1rem, env(safe-area-inset-right))",
        bottom: "max(1rem, env(safe-area-inset-bottom))",
        zIndex: 60,
        display: "inline-flex",
        alignItems: "center",
        gap: "0.5rem",
        height: "3.25rem",
        padding: "0 1.1rem",
        borderRadius: "999px",
        background: "#25D366",
        color: "#0b2a16",
        fontWeight: 600,
        fontSize: "0.95rem",
        textDecoration: "none",
        boxShadow: "0 6px 20px rgba(0,0,0,.22)",
      }}
    >
      {x.botao}
    </a>
  );
}
