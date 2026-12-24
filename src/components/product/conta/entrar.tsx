"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { lerRespostas } from "@/lib/product/onboarding";
import { authClient } from "@/lib/auth-client";
import { eventoMedicao, jornada } from "@/lib/medicao";
import { COMO_CONHECEU, ROTULO_COMO_CONHECEU, guardarResposta } from "@/lib/origem";
import { rota, type Lingua } from "@/lib/lingua";

/** Entrar e criar conta, nas duas versões: /login (inglês) e /br/login (português). */

const TEXTO = {
  en: {
    senhaErrada: "Email or password is incorrect.",
    jaExiste: "An account with this email already exists. Try signing in.",
    senhaCurta: "Your password needs at least 8 characters.",
    semRede: "We couldn't reach the server. Check your connection and try again.",
    falhaEntrar: "We couldn't sign you in right now. Please try again in a moment.",
    falhaCriar: "We couldn't create your account right now. Please try again in a moment.",
    voltar: "← back",
    tituloEntrar: "Sign in to SmartDayZ",
    tituloCriar: "Create your account",
    subEntrar: "Your planner, your daily matrix and the most out of your energy peak.",
    subCriar: () => "7-day free trial, no card needed. Then you decide if you want to keep going.",
    nome: "What should we call you?",
    email: "Email",
    senha: "Password",
    esconder: "hide",
    mostrar: "show",
    regra: "At least 8 characters.",
    esqueci: "Forgot password?",
    conheceu: "How did you hear about SmartDayZ?",
    opcional: "(optional)",
    escolha: "Choose an option",
    rotuloConheceu: (o: (typeof COMO_CONHECEU)[number]) => ROTULO_COMO_CONHECEU[o],
    aguarde: "One moment…",
    botaoEntrar: "Sign in",
    botaoCriar: () => "Create account and start trial",
    subCriarGratis: "SmartDayZ is free. Your planner is saved on this device.",
    botaoCriarGratis: "Create account",
    irCriar: "No account yet? Create one",
    irEntrar: "Already have an account? Sign in",
  },
  pt: {
    senhaErrada: "E-mail ou senha incorretos.",
    jaExiste: "Já existe uma conta com este e-mail. Tente entrar.",
    senhaCurta: "A senha precisa ter pelo menos 8 caracteres.",
    semRede: "Não conseguimos falar com o servidor. Confira sua conexão e tente de novo.",
    falhaEntrar: "Não conseguimos entrar agora. Tente de novo daqui a pouco.",
    falhaCriar: "Não conseguimos criar sua conta agora. Tente de novo daqui a pouco.",
    voltar: "← voltar",
    tituloEntrar: "Entrar no SmartDayZ",
    tituloCriar: "Crie sua conta",
    subEntrar: "Sua agenda, sua matriz do dia e o melhor do seu pico de energia.",
    subCriar: (_dias: number, querPro: boolean) =>
      querPro
        ? "Crie sua conta e depois comece o teste grátis do Pro. O cartão é pedido no passo seguinte, e nada é cobrado durante o teste."
        : "A conta grátis guarda a sua agenda e sincroniza entre os seus aparelhos.",
    nome: "Como podemos te chamar?",
    email: "E-mail",
    senha: "Senha",
    esconder: "esconder",
    mostrar: "mostrar",
    regra: "Pelo menos 8 caracteres.",
    esqueci: "Esqueceu a senha?",
    conheceu: "Como você conheceu o SmartDayZ?",
    opcional: "(opcional)",
    escolha: "Escolha uma opção",
    // as respostas já são guardadas em português
    rotuloConheceu: (o: (typeof COMO_CONHECEU)[number]) => o,
    aguarde: "Um momento…",
    botaoEntrar: "Entrar",
    botaoCriar: (_dias: number, querPro: boolean) => (querPro ? "Criar conta e continuar" : "Criar conta grátis"),
    subCriarGratis: "A conta é grátis.",
    botaoCriarGratis: "Criar conta grátis",
    irCriar: "Ainda não tem conta? Crie uma",
    irEntrar: "Já tem conta? Entre",
  },
};

/** Traduz o recado técnico do Better Auth pra uma frase que a pessoa entende. */
function recado(bruto: string, modo: "login" | "signup", lingua: Lingua) {
  const x = TEXTO[lingua];
  const t = bruto.toLowerCase();
  if (t.includes("invalid") && t.includes("password")) return x.senhaErrada;
  if (t.includes("invalid email") || t.includes("user not found")) return x.senhaErrada;
  if (t.includes("already") || t.includes("exists")) return x.jaExiste;
  if (t.includes("password") && t.includes("short")) return x.senhaCurta;
  if (t.includes("network") || t.includes("fetch")) return x.semRede;
  return modo === "login" ? x.falhaEntrar : x.falhaCriar;
}

type Cadastro = { data?: { user?: { id?: string } }; error?: { message?: string } };

/** A conta nasce no plano grátis, sem o teste antigo sem cartão (/api/conta/cadastro). */
async function cadastrar(dados: { email: string; password: string; name: string }): Promise<Cadastro> {
  const r = await fetch("/api/conta/cadastro", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(dados),
  });
  const corpo = await r.json().catch(() => ({}));
  return r.ok ? { data: corpo } : { error: { message: corpo?.message ?? "signup failed" } };
}

/** `oferecePro`: o interruptor da oferta (src/lib/billing/oferta.ts), lido no servidor pela página. */
export function Entrar({
  lingua = "en",
  trialDias = 7,
  oferecePro = true,
}: {
  lingua?: Lingua;
  trialDias?: number;
  oferecePro?: boolean;
}) {
  const x = TEXTO[lingua];
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [verSenha, setVerSenha] = useState(false);
  const [name, setName] = useState("");
  // Opcional de propósito: não trava o cadastro. É o que mostra se grupo, Instagram e busca
  // estão trazendo gente, porque esses caminhos não deixam rastro de anúncio.
  const [comoConheceu, setComoConheceu] = useState("");
  const [error, setError] = useState<string | null>(null);
  // Veio de "Começar o teste grátis" (?plano=pro): depois de entrar, a agenda abre a oferta do teste,
  // que pede o cartão na página do provedor. Sem isso, a conta nasce no plano grátis.
  const [querPro, setQuerPro] = useState(false);
  const [loading, setLoading] = useState(false);
  const comecou = useRef(false);

  // Primeiro toque num campo do cadastro: é o degrau "começou o cadastro" da jornada no
  // Lab2AppZ. Quem abre o formulário e não toca em nada desistiu antes dele; quem toca e
  // não termina, desistiu nele (e a jornada mostra em qual campo). Login não conta.
  function aoComecar() {
    if (mode !== "signup" || comecou.current) return;
    comecou.current = true;
    jornada("evento", "cadastro_inicio");
  }
  const id = useId();

  // Vindo do onboarding (/quiz): abre no cadastro e reaproveita nome e e-mail
  // que a pessoa já digitou lá (ficam no aparelho, não na URL).
  // (lido depois da hidratação: localStorage e URL só existem no navegador)
  useEffect(() => {
    const t = setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      if (params.get("modo") === "cadastro") setMode("signup");
      if (params.get("plano") === "pro") setQuerPro(true);
      const r = lerRespostas();
      if (r?.email) setEmail((e) => e || r.email || "");
      if (r?.nome) setName((n) => n || r.nome || "");
    }, 0);
    return () => clearTimeout(t);
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === "signup") {
        // Vai no cookie de origem (lib/origem.ts), que o servidor lê quando a conta nasce.
        guardarResposta(comoConheceu);
        const dados = { email, password, name: name || email.split("@")[0] };
        const res = await cadastrar(dados);
        if (res.error) throw new Error(res.error.message ?? "signup failed");
        // Conversão que o anúncio persegue. Fica depois do sucesso: conta que falhou não
        // é conversão, e contar errado ensina o anúncio a buscar a pessoa errada.
        eventoMedicao("cadastro");
        // Liga esta jornada à conta, para a compra avisada pelo servidor cair no anúncio
        // certo. É só o id interno, sem nome nem e-mail.
        if (res.data?.user?.id) jornada("conta", res.data.user.id);
      } else {
        const res = await authClient.signIn.email({ email, password });
        if (res.error) throw new Error(res.error.message ?? "login failed");
      }
      router.push(querPro ? `${rota(lingua, "app")}?pro=assinar` : rota(lingua, "app"));
      router.refresh();
    } catch (err) {
      const frase = recado(err instanceof Error ? err.message : String(err), mode, lingua);
      setError(frase);
      // A frase que a pessoa leu, nunca o e-mail: é o que aparece em "Erros que apareceram".
      if (mode === "signup") jornada("erro", `Cadastro: ${frase}`);
    } finally {
      setLoading(false);
    }
  }

  const campo =
    "w-full rounded-btn border border-hairline bg-transparent px-3 py-2.5 text-sm outline-none focus:border-signal";
  const rotulo = "block text-sm font-medium text-ink";

  return (
    <main className="mx-auto flex min-h-full w-full max-w-md flex-col justify-center gap-6 px-6 py-16">
      <div className="space-y-1">
        <Link href={rota(lingua, "home")} className="-my-2 inline-block py-2 text-sm text-slate hover:text-ink">
          {x.voltar}
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">
          {mode === "login" ? x.tituloEntrar : x.tituloCriar}
        </h1>
        <p className="text-sm text-slate">{mode === "login" ? x.subEntrar : oferecePro ? x.subCriar(trialDias, querPro) : x.subCriarGratis}</p>
      </div>

      <form onSubmit={onSubmit} onFocus={aoComecar} className="space-y-4" noValidate={false}>
        {mode === "signup" && (
          <div className="space-y-1.5">
            <label className={rotulo} htmlFor={`${id}-nome`}>
              {x.nome}
            </label>
            <input
              id={`${id}-nome`}
              className={campo}
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
            />
          </div>
        )}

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

        <div className="space-y-1.5">
          <label className={rotulo} htmlFor={`${id}-senha`}>
            {x.senha}
          </label>
          <div className="relative">
            <input
              id={`${id}-senha`}
              className={`${campo} pr-20`}
              type={verSenha ? "text" : "password"}
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              aria-describedby={mode === "signup" ? `${id}-regra` : undefined}
            />
            <button
              type="button"
              onClick={() => setVerSenha(!verSenha)}
              aria-pressed={verSenha}
              className="absolute right-1 top-1/2 -translate-y-1/2 rounded px-3 py-2.5 text-xs font-medium text-slate hover:text-ink"
            >
              {verSenha ? x.esconder : x.mostrar}
            </button>
          </div>
          {mode === "signup" && (
            <p id={`${id}-regra`} className="text-xs text-slate">
              {x.regra}
            </p>
          )}
          {mode === "login" && (
            <p className="text-right text-xs">
              <Link href={rota(lingua, "esqueci")} className="-my-2 inline-block py-2 text-slate underline hover:text-ink">
                {x.esqueci}
              </Link>
            </p>
          )}
        </div>

        {mode === "signup" && (
          <div className="space-y-1.5">
            <label className={rotulo} htmlFor={`${id}-conheceu`}>
              {x.conheceu} <span className="font-normal text-slate">{x.opcional}</span>
            </label>
            <select
              id={`${id}-conheceu`}
              className={campo}
              value={comoConheceu}
              onChange={(e) => setComoConheceu(e.target.value)}
            >
              <option value="">{x.escolha}</option>
              {COMO_CONHECEU.map((o) => (
                <option key={o} value={o}>
                  {x.rotuloConheceu(o)}
                </option>
              ))}
            </select>
          </div>
        )}

        {error && (
          <p role="alert" className="rounded-btn bg-signal/10 px-3 py-2 text-sm text-signal">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-btn bg-signal py-2.5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
        >
          {loading ? x.aguarde : mode === "login" ? x.botaoEntrar : oferecePro ? x.botaoCriar(trialDias, querPro) : x.botaoCriarGratis}
        </button>
      </form>

      <button
        type="button"
        className="py-2 text-sm text-slate hover:text-ink"
        onClick={() => {
          setMode(mode === "login" ? "signup" : "login");
          setError(null);
        }}
      >
        {mode === "login" ? x.irCriar : x.irEntrar}
      </button>
    </main>
  );
}
