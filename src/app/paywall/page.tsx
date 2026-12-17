import { redirect } from "next/navigation";

/** A assinatura do Pro fica na agenda (/app), que mostra o pagamento pelo Asaas. */
export default function PaywallPage() {
  redirect("/app");
}
