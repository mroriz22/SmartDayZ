"use client";

import Link from "next/link";
import { useId, useState, useSyncExternalStore } from "react";

const campo = "w-full rounded-btn border border-hairline bg-transparent px-3 py-2.5 text-sm outline-none focus:border-signal";
const rotulo = "block text-sm font-medium text-ink";

// O token vem da URL (?token=...). Não muda na página, então não há o que assinar.
const semAssinatura = () => () => {};
const tokenDaUrl = () => new URLSearchParams(window.location.search).get("token") ?? "";
const tokenNoServidor = () => null;

export default function RedefinirPage() {
  const id = useId();
  const token = useSyncExternalStore(semAssinatura, tokenDaUrl, tokenNoServidor);
  const [senha, setSenha] = useState("");
  const [confirma, setConfirma] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [feito, setFeito] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function trocar(e: React.FormEvent) {
    e.preventDefault();
    if (senha.length < 8) return setErro("A senha precisa de pelo menos 8 caracteres.");
    if (senha !== confirma) return setErro("As duas senhas não batem.");
    setEnviando(true);
    setErro(null);
    try {
      const r = await fetch("/api/conta/redefinir", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, senha }),
      });
      const dados = (await r.json().catch(() => ({}))) as { erro?: string };
      if (!r.ok) setErro(dados.erro ?? "Não consegui trocar a senha agora.");
      else setFeito(true);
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
        <h1 className="text-2xl font-semibold tracking-tight text-ink">Criar nova senha</h1>
      </div>

      {feito ? (
        <div className="space-y-4">
          <p role="status" className="rounded-btn bg-signal/10 px-3 py-2 text-sm text-ink">
            Senha trocada. Pode entrar com a senha nova.
          </p>
          <Link href="/login" className="inline-flex w-full justify-center rounded-btn bg-signal px-4 py-3 text-sm font-medium text-white hover:opacity-90">
            Entrar
          </Link>
        </div>
      ) : token === "" ? (
        <p role="alert" className="rounded-btn bg-signal/10 px-3 py-2 text-sm text-signal">
          Esse link está incompleto. Peça outro em esqueci a senha.
        </p>
      ) : (
        <form onSubmit={trocar} className="space-y-4">
          <div className="space-y-1.5">
            <label className={rotulo} htmlFor={`${id}-senha`}>
              Senha nova
            </label>
            <input
              id={`${id}-senha`}
              className={campo}
              type="password"
              required
              minLength={8}
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              autoComplete="new-password"
            />
            <p className="text-xs text-slate">Pelo menos 8 caracteres.</p>
          </div>
          <div className="space-y-1.5">
            <label className={rotulo} htmlFor={`${id}-confirma`}>
              Repita a senha nova
            </label>
            <input
              id={`${id}-confirma`}
              className={campo}
              type="password"
              required
              value={confirma}
              onChange={(e) => setConfirma(e.target.value)}
              autoComplete="new-password"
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
            {enviando ? "Salvando…" : "Salvar a senha nova"}
          </button>
        </form>
      )}
    </main>
  );
}
