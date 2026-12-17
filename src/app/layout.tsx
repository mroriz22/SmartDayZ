import type { Metadata } from "next";
import { Inter, Manrope } from "next/font/google";
import "./globals.css";
import { SuporteWhatsAppEn } from "@/components/suporte-whatsapp-en";
import { Medicao } from "@/components/medicao";
import { GuardarOrigem } from "@/components/guardar-origem";

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const appName = process.env.APP_NAME ?? "SmartDayZ";

const title = `${appName}: plan your day with direction`;
const description =
  "Organize your tasks, see what's urgent and what's important, and plan your day around the Eisenhower matrix and your energy peak. You always make the final call.";

export const metadata: Metadata = {
  // Domínio de produção fixo: og:image precisa de URL absoluta que abra fora do servidor.
  metadataBase: new URL("https://smartdayz.com"),
  title,
  description,
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    siteName: appName,
    title,
    description,
  },
  twitter: { card: "summary_large_image", title, description },
  // PWA: o mesmo manifest do app (/app), para instalar também a partir da landing.
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: appName, statusBarStyle: "default" },
  // Verificação de domínio do Google (Search Console) e da Meta, lidas do ambiente na hora
  // do build. Sem valor, a tag não sai (nada de content vazio).
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
    other: process.env.META_DOMAIN_VERIFICATION
      ? { "facebook-domain-verification": process.env.META_DOMAIN_VERIFICATION }
      : undefined,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${manrope.variable} ${inter.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        {children}
        <SuporteWhatsAppEn produto={appName} />
        <Medicao />
        <GuardarOrigem />
      </body>
    </html>
  );
}
