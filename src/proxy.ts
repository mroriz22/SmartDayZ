import { NextResponse, type NextRequest } from "next/server";
import { CABECALHO_LINGUA } from "@/lib/lingua";

/**
 * Marca os pedidos da versão BR (/br) para o layout raiz já sair do servidor com
 * <html lang="pt-BR">: leitor de tela, tradutor do navegador e buscador leem o HTML antes de
 * qualquer script. Fora de /br o proxy nem roda e a página sai em inglês.
 */
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set(CABECALHO_LINGUA, "pt");
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: ["/br", "/br/:path*"] };
