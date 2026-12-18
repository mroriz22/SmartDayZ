"use client";

import { useEffect } from "react";
import { IDIOMA_HTML, type Lingua } from "@/lib/lingua";

/**
 * O <html lang> já sai do servidor certo (o proxy marca /br e o layout raiz põe "pt-BR";
 * src/proxy.ts). Na navegação sem recarregar o layout raiz não muda: as páginas de /br trocam para
 * "pt-BR" ao abrir e, ao sair, voltam para "en", porque fora de /br tudo é a versão em inglês.
 */
export function IdiomaDaPagina({ lingua }: { lingua: Lingua }) {
  useEffect(() => {
    const raiz = document.documentElement;
    raiz.lang = IDIOMA_HTML[lingua];
    return () => {
      raiz.lang = IDIOMA_HTML.en;
    };
  }, [lingua]);
  return null;
}
