"use client";

import Link from "next/link";
import { useId, useState } from "react";

const campo = "w-full rounded-btn border border-hairline bg-transparent px-3 py-2.5 text-sm outline-none focus:border-signal";
const rotulo = "block text-sm font-medium text-ink";

export default function EsqueciPage() {
  const id = useId();
  const [email, setEmail] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setErro(null);
    try {
      const r = await fetch("/api/conta/esqueci", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const dados = (await r.json().catch(() => ({}))) as { mensagem?: string; erro?: string };
      if (!r.ok) setErro(dados.erro ?? "Não consegui enviar agora. Tente de novo em instantes.");
      else setMensagem(dados.mensagem ?? "Se esse e-mail tiver conta, o link chega em alguns minutos.");
    } catch {
      setErro("Não deu para falar com o servidor. Confira a internet e tente de novo.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-md flex-col gap-6 px-6 py-16">
      <Link href="/login" className="text-sm text-slate hover:text-ink">
        ← voltar para entrar
      </Link>
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">Esqueci a senha</h1>
        <p className="text-sm text-slate">Digite o e-mail da conta. Mandamos um link para criar uma senha nova.</p>
      </div>

      {mensagem ? (
        <p role="status" className="rounded-btn bg-signal/10 px-3 py-2 text-sm text-ink">
          {mensagem}
        </p>
      ) : (
        <form onSubmit={enviar} className="space-y-4">
          <div className="space-y-1.5">
            <label className={rotulo} htmlFor={`${id}-email`}>
              E-mail
            </label>
            <input
              id={`${id}-email`}
              className={campo}
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />
          </div>
          {erro && (
            <p role="alert" className="rounded-btn bg-signal/10 px-3 py-2 text-sm text-signal">
              {erro}
            </p>
          )}
          <button
            type="submit"
            disabled={enviando}
            className="w-full rounded-btn bg-signal px-4 py-3 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60"
          >
            {enviando ? "Enviando…" : "Enviar o link"}
          </button>
        </form>
      )}
    </main>
  );
}
