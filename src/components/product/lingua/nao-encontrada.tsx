"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { linguaDoCaminho, rota } from "@/lib/lingua";
import { IdiomaDaPagina } from "./idioma-da-pagina";

const TEXTO = {
  en: {
    titulo: "This page doesn’t exist",
    texto:
      "The address may have moved, or the link you followed is missing part of its address. Here are some pages that work.",
    agenda: "Go to the home page",
    planos: "See plans",
    entrar: "Sign in to your account",
  },
  pt: {
    titulo: "Esta página não existe",
    texto:
      "O endereço pode ter mudado, ou o link que você seguiu está faltando um pedaço. Aqui estão algumas páginas que funcionam.",
    agenda: "Ir para a página inicial",
    planos: "Ver os planos",
    entrar: "Entrar na sua conta",
  },
};

/** Página 404 nas duas versões: endereço debaixo de /br responde em português. */
export function PaginaNaoEncontrada() {
  const lingua = linguaDoCaminho(usePathname());
  const x = TEXTO[lingua];
  return (
    <main lang={lingua === "pt" ? "pt-BR" : "en"} className="mx-auto flex min-h-full w-full max-w-md flex-col justify-center gap-5 px-6 py-24">
      {/* a 404 sai do layout raiz ("en"), mesmo debaixo de /br */}
      <IdiomaDaPagina lingua={lingua} />
      <p className="text-sm font-medium uppercase tracking-widest text-mist">SmartDayZ</p>
      <h1 className="text-3xl font-semibold tracking-tight text-ink">{x.titulo}</h1>
      <p className="text-slate">{x.texto}</p>
      <div className="flex flex-wrap gap-3">
        <Link
          href={rota(lingua, "home")}
          className="rounded-btn bg-signal px-4 py-2.5 text-sm font-medium text-white hover:opacity-90"
        >
          {x.agenda}
        </Link>
        <Link
          href={rota(lingua, "precos")}
          className="rounded-btn border border-hairline px-4 py-2.5 text-sm font-medium hover:border-signal"
        >
          {x.planos}
        </Link>
        <Link
          href={rota(lingua, "login")}
          className="rounded-btn border border-hairline px-4 py-2.5 text-sm font-medium hover:border-signal"
        >
          {x.entrar}
        </Link>
      </div>
    </main>
  );
}
