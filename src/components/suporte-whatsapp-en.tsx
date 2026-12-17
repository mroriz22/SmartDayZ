"use client";

import { usePathname } from "next/navigation";
import { linkSuporte } from "@/factory/SuporteWhatsApp";

/**
 * Botão de suporte no WhatsApp em inglês. O da fábrica (src/factory, protegido) só fala
 * português; este usa o mesmo número e aparece nas mesmas telas em que a pessoa costuma travar.
 */
const TELAS_CRITICAS = ["/pricing", "/paywall", "/login", "/forgot-password", "/reset-password"];

const NOMES_DE_TELA: Record<string, string> = {
  "/pricing": "Pricing",
  "/paywall": "Plan notice",
  "/login": "Sign in",
  "/forgot-password": "Forgot password",
  "/reset-password": "New password",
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
  const mensagem = [
    `Hi! I need help with ${produto}.`,
    `Page: ${NOMES_DE_TELA[pathname] ?? pathname}`,
    "",
    "My question: ",
  ].join("\n");

  if (variante === "menu") {
    return (
      <a href={linkSuporte(mensagem)} target="_blank" rel="noopener noreferrer" className={className} data-suporte="menu">
        Contact support
      </a>
    );
  }
  if (!TELAS_CRITICAS.includes(pathname)) return null;

  return (
    <a
      href={linkSuporte(mensagem)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Talk to support on WhatsApp"
      title="Talk to support on WhatsApp"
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
      Support
    </a>
  );
}
