// Asaas de mentira para os testes: responde às rotas que src/lib/billing/provedores/asaas.ts usa, no
// formato do sandbox (18/12/2026): Checkout com link, assinatura e cobranças com checkoutSession e sem
// referência até o app gravar a dele. Sem rede de verdade.
//
// Como biblioteca:  const a = await iniciarAsaasFalso({ chave })   →  a.url termina em /v3
// Sozinho (E2E):    node scripts/testes/asaas-falso.mjs <porta> <chave>
//   controle: GET /_teste/estado, POST /_teste/pagamento (guarda ou muda uma cobrança: {id, ...campos})
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";

function lerCorpo(req) {
  return new Promise((ok) => {
    let b = "";
    req.on("data", (c) => (b += c));
    req.on("end", () => ok(b));
  });
}

export async function iniciarAsaasFalso({ chave, porta = 0 } = {}) {
  const estado = { chamadas: [], checkouts: {}, pagamentos: {}, assinaturas: {}, apagadas: [] };
  let seq = 0;
  const servidor = createServer(async (req, res) => {
    const url = new URL(req.url, "http://x");
    const bruto = await lerCorpo(req);
    const corpo = bruto ? JSON.parse(bruto) : undefined;
    const responder = (status, obj) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(obj));
    };
    if (url.pathname === "/_teste/estado") return responder(200, estado);
    if (url.pathname === "/_teste/pagamento" && req.method === "POST") {
      estado.pagamentos[corpo.id] = { ...(estado.pagamentos[corpo.id] ?? {}), ...corpo };
      return responder(200, estado.pagamentos[corpo.id]);
    }
    estado.chamadas.push({ metodo: req.method, caminho: url.pathname + url.search, corpo });
    if (req.headers.access_token !== chave) return responder(401, { errors: [{ code: "invalid_access_token" }] });
    const p = url.pathname.replace(/^\/v3/, "");
    let m;
    if (p === "/checkouts" && req.method === "POST") {
      if (corpo.customer) return responder(400, { errors: [{ description: "Endereço do cliente é obrigatório" }] });
      if (!corpo.callback?.successUrl) return responder(400, { errors: [{ description: "callback obrigatório" }] });
      seq += 1;
      // id que não se repete entre rodadas: o banco do teste guarda o Checkout → conta da rodada anterior
      const id = `chk_${randomUUID().slice(0, 8)}_${seq}`;
      estado.checkouts[id] = corpo;
      return responder(200, { id, link: `https://sandbox.asaas.test/checkoutSession/show?id=${id}` });
    }
    if ((m = /^\/subscriptions\/([^/]+)\/payments$/.exec(p)) && req.method === "GET") {
      const data = Object.values(estado.pagamentos).filter((x) => x.subscription === m[1]);
      return responder(200, { data });
    }
    if ((m = /^\/subscriptions\/([^/]+)$/.exec(p))) {
      if (req.method === "PUT") {
        estado.assinaturas[m[1]] = { ...(estado.assinaturas[m[1]] ?? { id: m[1] }), ...corpo };
        return responder(200, estado.assinaturas[m[1]]);
      }
      if (req.method === "DELETE") {
        if (estado.apagadas.includes(m[1])) return responder(404, { errors: [{ code: "not_found" }] });
        estado.apagadas.push(m[1]);
        // como o Asaas: as cobranças pendentes da assinatura somem
        for (const x of Object.values(estado.pagamentos)) if (x.subscription === m[1] && x.status === "PENDING") x.status = "DELETED";
        return responder(200, { deleted: true, id: m[1] });
      }
    }
    if ((m = /^\/payments\/([^/]+)$/.exec(p))) {
      const pag = estado.pagamentos[m[1]];
      if (!pag) return responder(404, { errors: [{ code: "not_found" }] });
      if (req.method === "PUT") {
        Object.assign(pag, corpo);
        return responder(200, pag);
      }
      return responder(200, pag);
    }
    return responder(404, { errors: [{ code: "rota_desconhecida", description: `${req.method} ${p}` }] });
  });
  await new Promise((ok) => servidor.listen(porta, "127.0.0.1", ok));
  const { port } = servidor.address();
  return {
    url: `http://127.0.0.1:${port}/v3`,
    estado,
    guardarPagamento: (pag) => (estado.pagamentos[pag.id] = { ...(estado.pagamentos[pag.id] ?? {}), ...pag }),
    fechar: () => new Promise((ok) => servidor.close(ok)),
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [porta, chave] = process.argv.slice(2);
  const a = await iniciarAsaasFalso({ chave, porta: Number(porta) });
  console.log(`Asaas falso em ${a.url}`);
}
