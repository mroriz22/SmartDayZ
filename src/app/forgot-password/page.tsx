"use client";

import Link from "next/link";
import { useId, useState } from "react";

const campo = "w-full rounded-btn border border-hairline bg-transparent px-3 py-2.5 text-sm outline-none focus:border-signal";
const rotulo = "block text-sm font-medium text-ink";

export default function ForgotPasswordPage() {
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
      if (!r.ok) setErro(dados.erro ?? "We couldn't send it right now. Please try again in a moment.");
      else setMensagem(dados.mensagem ?? "If this email has an account, the link will arrive in a few minutes.");
    } catch {
      setErro("We couldn't reach the server. Check your connection and try again.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-md flex-col gap-6 px-6 py-16">
      <Link href="/login" className="text-sm text-slate hover:text-ink">
        ← back to sign in
      </Link>
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">Forgot your password?</h1>
        <p className="text-sm text-slate">Enter your account email and we’ll send you a link to create a new password.</p>
      </div>

      {mensagem ? (
        <p role="status" className="rounded-btn bg-signal/10 px-3 py-2 text-sm text-ink">
          {mensagem}
        </p>
      ) : (
        <form onSubmit={enviar} className="space-y-4">
          <div className="space-y-1.5">
            <label className={rotulo} htmlFor={`${id}-email`}>
              Email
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
            {enviando ? "Sending…" : "Send the link"}
          </button>
        </form>
      )}
    </main>
  );
}
