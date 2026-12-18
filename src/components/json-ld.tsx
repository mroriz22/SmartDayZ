/** Dados estruturados (JSON-LD) da página. O "<" vira escape para nenhum texto fechar o script antes da hora. */
export function JsonLd({ dados }: { dados: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(dados).replace(/</g, "\\u003c") }}
    />
  );
}
