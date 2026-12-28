import { redirect } from "next/navigation";
import { getSessionAccess } from "./access";

type Props = {
  children: React.ReactNode;
  /** Feature flag opcional (ex: "api", "exports"). */
  feature?: string;
};

/**
 * Server Component wrapper: sem acesso, vai para /paywall. Cole em qualquer layout Lovable:
 *
 *   <RequireAccess>
 *     {children}
 *   </RequireAccess>
 */
export async function RequireAccess({ children, feature }: Props) {
  const ctx = await getSessionAccess();
  if (!ctx) redirect("/login");

  if (!ctx.access.allowed) {
    redirect(`/paywall?reason=${encodeURIComponent(ctx.access.reason ?? "blocked")}`);
  }

  if (feature) {
    const ok =
      ctx.access.features.includes("*") || ctx.access.features.includes(feature);
    if (!ok) {
      redirect("/paywall?reason=feature");
    }
  }

  return <>{children}</>;
}
