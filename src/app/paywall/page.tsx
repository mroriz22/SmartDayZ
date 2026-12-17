import { getSessionAccess } from "@/factory/access";
import { PaywallScreen } from "@/factory/PaywallScreen";
import { redirect } from "next/navigation";
import { asaasLigado } from "@/lib/asaas/api";

export default async function PaywallPage() {
  // Com o Pro pelo Asaas, a assinatura fica no painel da agenda (/app).
  if (asaasLigado()) redirect("/app");
  const ctx = await getSessionAccess();
  if (!ctx) redirect("/login");
  if (ctx.access.allowed) redirect("/app");
  return <PaywallScreen access={ctx.access} userId={ctx.user.id} />;
}
