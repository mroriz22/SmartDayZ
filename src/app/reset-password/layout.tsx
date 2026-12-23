import { metaPrivada } from "@/lib/seo";

/** A página é um componente de cliente: o metadata fica aqui, no layout da pasta. */
export const metadata = metaPrivada("New password · SmartDayZ");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
