"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { lerRespostas } from "@/lib/product/onboarding";
import { authClient } from "@/lib/auth-client";
import { eventoMedicao, jornada } from "@/lib/medicao";
import { COMO_CONHECEU, ROTULO_COMO_CONHECEU, guardarResposta } from "@/lib/origem";

/** Traduz o recado técnico do Better Auth pra uma frase que a pessoa entende. */
function recado(bruto: string, modo: "login" | "signup") {
  const t = bruto.toLowerCase();
  if (t.includes("invalid") && t.includes("password")) return "Email or password is incorrect.";
  if (t.includes("invalid email") || t.includes("user not found")) return "Email or password is incorrect.";
  if (t.includes("already") || t.includes("exists")) return "An account with this email already exists. Try signing in.";
  if (t.includes("password") && t.includes("short")) return "Your password needs at least 8 characters.";
  if (t.includes("network") || t.includes("fetch")) return "We couldn't reach the server. Check your connection and try again.";
  return modo === "login"
    ? "We couldn't sign you in right now. Please try again in a moment."
    : "We couldn't create your account right now. Please try again in a moment.";
}

export default function LoginPage() {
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
  // Veio de "Start free trial" (?plano=pro): depois de entrar, a agenda abre a oferta do teste,
  // que pede o cartão no Checkout da Stripe. Sem isso, a conta nasce no plano grátis.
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
        const res = await authClient.signUp.email({ email, password, name: name || email.split("@")[0] });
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
      router.push(querPro ? "/app?pro=assinar" : "/app");
      router.refresh();
    } catch (err) {
      const frase = recado(err instanceof Error ? err.message : String(err), mode);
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
        <Link href="/" className="text-sm text-slate hover:text-ink">
          ← back
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">
          {mode === "login" ? "Sign in to SmartDayZ" : "Create your account"}
        </h1>
        <p className="text-sm text-slate">
          {mode === "login"
            ? "Your planner, your daily matrix and the most out of your energy peak."
            : querPro
              ? "Create your account, then start your free Pro trial. You add a card on the next step, and nothing is charged during the trial."
              : "A free account keeps your planner saved and in sync across your devices."}
        </p>
      </div>

      <form onSubmit={onSubmit} onFocus={aoComecar} className="space-y-4" noValidate={false}>
        {mode === "signup" && (
          <div className="space-y-1.5">
            <label className={rotulo} htmlFor={`${id}-nome`}>
              What should we call you?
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

        <div className="space-y-1.5">
          <label className={rotulo} htmlFor={`${id}-senha`}>
            Password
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
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-xs font-medium text-slate hover:text-ink"
            >
              {verSenha ? "hide" : "show"}
            </button>
          </div>
          {mode === "signup" && (
            <p id={`${id}-regra`} className="text-xs text-slate">
              At least 8 characters.
            </p>
          )}
          {mode === "login" && (
            <p className="text-right text-xs">
              <Link href="/forgot-password" className="text-slate underline hover:text-ink">
                Forgot password?
              </Link>
            </p>
          )}
        </div>

        {mode === "signup" && (
          <div className="space-y-1.5">
            <label className={rotulo} htmlFor={`${id}-conheceu`}>
              How did you hear about SmartDayZ?{" "}
              <span className="font-normal text-slate">(optional)</span>
            </label>
            <select
              id={`${id}-conheceu`}
              className={campo}
              value={comoConheceu}
              onChange={(e) => setComoConheceu(e.target.value)}
            >
              <option value="">Choose an option</option>
              {COMO_CONHECEU.map((o) => (
                <option key={o} value={o}>
                  {ROTULO_COMO_CONHECEU[o]}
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
          {loading ? "One moment…" : mode === "login" ? "Sign in" : querPro ? "Create account and continue" : "Create free account"}
        </button>
      </form>

      <button
        type="button"
        className="text-sm text-slate hover:text-ink"
        onClick={() => {
          setMode(mode === "login" ? "signup" : "login");
          setError(null);
        }}
      >
        {mode === "login" ? "No account yet? Create one" : "Already have an account? Sign in"}
      </button>
    </main>
  );
}
