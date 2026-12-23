"use client";

import Link from "next/link";
import { useId, useState, useSyncExternalStore } from "react";
import { rota, type Lingua } from "@/lib/lingua";

/**
 * "Esqueci a senha" e "nova senha", nas duas versões: /forgot-password e /reset-password
 * (inglês), /br/esqueci-a-senha e /br/nova-senha (português). A língua vai junto no pedido,
 * para o e-mail e as respostas do servidor saírem na mesma língua da página.
 */

const campo = "w-full rounded-btn border border-hairline bg-transparent px-3 py-2.5 text-sm outline-none focus:border-signal";
const rotulo = "block text-sm font-medium text-ink";

const TEXTO = {
  en: {
    voltarEntrar: "← back to sign in",
    semRede: "We couldn't reach the server. Check your connection and try again.",
    // esqueci
    esqueciTitulo: "Forgot your password?",
    esqueciSub: "Enter your account email and we’ll send you a link to create a new password.",
    esqueciFalha: "We couldn't send it right now. Please try again in a moment.",
    esqueciOk: "If this email has an account, the link will arrive in a few minutes.",
    email: "Email",
    enviando: "Sending…",
    enviar: "Send the link",
    // nova senha
    novaTitulo: "Create a new password",
    curta: "Your password needs at least 8 characters.",
    diferentes: "The two passwords don't match.",
    novaFalha: "We couldn't change your password right now.",
    trocada: "Password changed. You can sign in with your new password.",
    entrar: "Sign in",
    incompleto: "This link is incomplete. Request a new one from “Forgot password”.",
    nova: "New password",
    regra: "At least 8 characters.",
    repetir: "Repeat new password",
    salvando: "Saving…",
    salvar: "Save new password",
  },
  pt: {
    voltarEntrar: "← voltar para entrar",
    semRede: "Não conseguimos falar com o servidor. Confira sua conexão e tente de novo.",
    esqueciTitulo: "Esqueceu a senha?",
    esqueciSub: "Digite o e-mail da sua conta e enviamos um link para você criar uma senha nova.",
    esqueciFalha: "Não conseguimos enviar agora. Tente de novo daqui a pouco.",
    esqueciOk: "Se este e-mail tiver conta, o link chega em alguns minutos.",
    email: "E-mail",
    enviando: "Enviando…",
    enviar: "Enviar o link",
    novaTitulo: "Crie uma senha nova",
    curta: "A senha precisa ter pelo menos 8 caracteres.",
    diferentes: "As duas senhas não são iguais.",
    novaFalha: "Não conseguimos trocar sua senha agora.",
    trocada: "Senha trocada. Você já pode entrar com a senha nova.",
    entrar: "Entrar",
    incompleto: "Este link está incompleto. Peça um novo em “Esqueceu a senha?”.",
    nova: "Senha nova",
    regra: "Pelo menos 8 caracteres.",
    repetir: "Repita a senha nova",
    salvando: "Salvando…",
    salvar: "Salvar senha nova",
  },
} satisfies Record<Lingua, Record<string, string>>;

export function EsqueciSenha({ lingua = "en" }: { lingua?: Lingua }) {
  const x = TEXTO[lingua];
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
        body: JSON.stringify({ email, lingua }),
      });
      const dados = (await r.json().catch(() => ({}))) as { mensagem?: string; erro?: string };
      if (!r.ok) setErro(dados.erro ?? x.esqueciFalha);
      else setMensagem(dados.mensagem ?? x.esqueciOk);
    } catch {
      setErro(x.semRede);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-md flex-col gap-6 px-6 py-16">
      <Link href={rota(lingua, "login")} className="-my-2 self-start py-2 text-sm text-slate hover:text-ink">
        {x.voltarEntrar}
      </Link>
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">{x.esqueciTitulo}</h1>
        <p className="text-sm text-slate">{x.esqueciSub}</p>
      </div>

      {mensagem ? (
        <p role="status" className="rounded-btn bg-signal/10 px-3 py-2 text-sm text-ink">
          {mensagem}
        </p>
      ) : (
        <form onSubmit={enviar} className="space-y-4">
          <div className="space-y-1.5">
            <label className={rotulo} htmlFor={`${id}-email`}>
              {x.email}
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
            {enviando ? x.enviando : x.enviar}
          </button>
        </form>
      )}
    </main>
  );
}

// O token vem da URL (?token=...). Não muda na página, então não há o que assinar.
const semAssinatura = () => () => {};
const tokenDaUrl = () => new URLSearchParams(window.location.search).get("token") ?? "";
const tokenNoServidor = () => null;

export function NovaSenha({ lingua = "en" }: { lingua?: Lingua }) {
  const x = TEXTO[lingua];
  const id = useId();
  const token = useSyncExternalStore(semAssinatura, tokenDaUrl, tokenNoServidor);
  const [senha, setSenha] = useState("");
  const [confirma, setConfirma] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [feito, setFeito] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function trocar(e: React.FormEvent) {
    e.preventDefault();
    if (senha.length < 8) return setErro(x.curta);
    if (senha !== confirma) return setErro(x.diferentes);
    setEnviando(true);
    setErro(null);
    try {
      const r = await fetch("/api/conta/redefinir", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, senha, lingua }),
      });
      const dados = (await r.json().catch(() => ({}))) as { erro?: string };
      if (!r.ok) setErro(dados.erro ?? x.novaFalha);
      else setFeito(true);
    } catch {
      setErro(x.semRede);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-md flex-col gap-6 px-6 py-16">
      <Link href={rota(lingua, "login")} className="-my-2 self-start py-2 text-sm text-slate hover:text-ink">
        {x.voltarEntrar}
      </Link>
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">{x.novaTitulo}</h1>
      </div>

      {feito ? (
        <div className="space-y-4">
          <p role="status" className="rounded-btn bg-signal/10 px-3 py-2 text-sm text-ink">
            {x.trocada}
          </p>
          <Link
            href={rota(lingua, "login")}
            className="inline-flex w-full justify-center rounded-btn bg-signal px-4 py-3 text-sm font-medium text-white hover:opacity-90"
          >
            {x.entrar}
          </Link>
        </div>
      ) : token === "" ? (
        <p role="alert" className="rounded-btn bg-signal/10 px-3 py-2 text-sm text-signal">
          {x.incompleto}
        </p>
      ) : (
        <form onSubmit={trocar} className="space-y-4">
          <div className="space-y-1.5">
            <label className={rotulo} htmlFor={`${id}-senha`}>
              {x.nova}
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
            <p className="text-xs text-slate">{x.regra}</p>
          </div>
          <div className="space-y-1.5">
            <label className={rotulo} htmlFor={`${id}-confirma`}>
              {x.repetir}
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
            {enviando ? x.salvando : x.salvar}
          </button>
        </form>
      )}
    </main>
  );
}
