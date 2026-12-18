"use client";

import { useEffect } from "react";
import { IDIOMA_HTML, type Lingua } from "@/lib/lingua";

/**
 * O <html lang> vem do layout raiz, que é um só para as duas versões ("en"). As páginas de /br
 * trocam para "pt-BR" ao abrir e devolvem ao sair, também na navegação sem recarregar.
 * O conteúdo já vai marcado com lang="pt-BR" no HTML do servidor (layout de /br).
 */
export function IdiomaDaPagina({ lingua }: { lingua: Lingua }) {
  useEffect(() => {
    const raiz = document.documentElement;
    const antes = raiz.lang;
    raiz.lang = IDIOMA_HTML[lingua];
    return () => {
      raiz.lang = antes;
    };
  }, [lingua]);
  return null;
}
