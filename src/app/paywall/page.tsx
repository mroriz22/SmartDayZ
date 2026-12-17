import { redirect } from "next/navigation";

/**
 * O SmartDayZ tem plano grátis: quem não tem o Pro continua na agenda (/app), e é lá, na conta,
 * que fica o assinar. A tela de paywall da fábrica (em português, com a Quack) não é mais usada.
 */
export default function PaywallPage() {
  redirect("/app");
}
