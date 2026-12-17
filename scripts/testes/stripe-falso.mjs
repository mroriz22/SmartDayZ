// Stripe de mentira para os testes: responde às rotas que src/lib/billing/provedores/stripe.ts usa
// e assina avisos como a Stripe (Stripe-Signature). Sem rede de verdade.
//
// Como biblioteca:  const s = await iniciarStripeFalso({ chave, porta: 0 })
// Sozinho (jornada): node scripts/testes/stripe-falso.mjs <porta> <chave>
//   controle: GET /_teste/estado, POST /_teste/fatura (guarda uma fatura para GET /v1/invoices/:id),
//             POST /_teste/assinatura (muda campos de uma assinatura: {id, status, trial_end...})
//
// Checkout com subscription_data[trial_period_days] cria a assinatura "trialing" com trial_end,
// como a Stripe faz depois que a pessoa cadastra o cartão no Checkout.
import { createServer } from "node:http";
import { createHmac } from "node:crypto";

export function assinarAviso(corpo, segredo, t = Math.floor(Date.now() / 1000)) {
  const v1 = createHmac("sha256", segredo).update(`${t}.${corpo}`).digest("hex");
  return `t=${t},v1=${v1}`;
}

/** O preço do Pro na Stripe simulada: US$ 7,99 por mês. */
export const PRECO_FALSO = { id: "price_pro_usd", object: "price", unit_amount: 799, currency: "usd", recurring: { interval: "month" } };

let seq = 0;
const RODADA = Math.random().toString(36).slice(2, 8);
export function eventoStripe(tipo, objeto) {
  seq += 1;
  return { id: `evt_${Date.now()}_${seq}`, object: "event", type: tipo, data: { object: objeto } };
}

function lerCorpo(req) {
  return new Promise((ok) => {
    let b = "";
    req.on("data", (c) => (b += c));
    req.on("end", () => ok(b));
  });
}

/** Junta campos do formulário com colchetes (a[b][c]=v) num objeto. */
function desdobrar(params) {
  const raiz = {};
  for (const [chave, valor] of params) {
    const partes = chave.replace(/\]/g, "").split("[");
    let no = raiz;
    for (let i = 0; i < partes.length - 1; i++) no = no[partes[i]] ??= {};
    no[partes[partes.length - 1]] = valor;
  }
  return raiz;
}

export async function iniciarStripeFalso({ chave, porta = 0 } = {}) {
  const estado = { chamadas: [], assinaturas: {}, faturas: {}, pagamentos: {}, sessoes: [] };
  const servidor = createServer(async (req, res) => {
    const url = new URL(req.url, "http://x");
    const corpoBruto = await lerCorpo(req);
    const responder = (status, obj) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(obj));
    };
    if (url.pathname === "/_teste/estado") return responder(200, estado);
    if (url.pathname === "/_teste/assinatura" && req.method === "POST") {
      const mudanca = JSON.parse(corpoBruto);
      const sub = estado.assinaturas[mudanca.id];
      if (!sub) return responder(404, { error: { message: "No such subscription" } });
      Object.assign(sub, mudanca);
      return responder(200, sub);
    }
    if (url.pathname === "/_teste/fatura" && req.method === "POST") {
      const f = JSON.parse(corpoBruto);
      estado.faturas[f.id] = f;
      if (f.payment_intent) estado.pagamentos[f.payment_intent] = f.id;
      return responder(200, { ok: true });
    }
    if (req.headers.authorization !== `Bearer ${chave}`) {
      return responder(401, { error: { message: "Invalid API Key provided", type: "invalid_request_error" } });
    }
    const form = desdobrar(new URLSearchParams(req.method === "GET" ? url.search : corpoBruto));
    estado.chamadas.push({ metodo: req.method, caminho: url.pathname, form });

    if (req.method === "POST" && url.pathname === "/v1/checkout/sessions") {
      // Prefixo do processo: como na Stripe de verdade, um id nunca se repete, nem entre rodadas
      // (o banco de teste guarda as marcas das rodadas anteriores).
      const n = `${RODADA}${Object.keys(estado.assinaturas).length + 1}`;
      const dias = Number(form.subscription_data?.trial_period_days ?? 0);
      const preco = form.line_items?.["0"]?.price;
      const sub = {
        id: `sub_${n}`,
        object: "subscription",
        status: dias > 0 ? "trialing" : "active",
        customer: `cus_${n}`,
        metadata: form.subscription_data?.metadata ?? {},
        trial_end: dias > 0 ? Math.floor(Date.now() / 1000) + dias * 86400 : null,
        cancel_at_period_end: false,
        cancel_at: null,
        items: { data: [{ quantity: 1, price: { ...PRECO_FALSO, id: preco } }] },
      };
      estado.assinaturas[sub.id] = sub;
      const sessao = { id: `cs_${n}`, url: `https://checkout.stripe.test/c/cs_${n}`, subscription: sub.id, form };
      estado.sessoes.push(sessao);
      return responder(200, sessao);
    }
    let m = url.pathname.match(/^\/v1\/subscriptions\/([^/]+)$/);
    if (m) {
      const sub = estado.assinaturas[decodeURIComponent(m[1])];
      if (!sub) return responder(404, { error: { message: "No such subscription", code: "resource_missing" } });
      if (req.method === "GET") return responder(200, sub);
      if (req.method === "DELETE") {
        if (sub.status === "canceled") return responder(400, { error: { message: "already canceled" } });
        sub.status = "canceled";
        return responder(200, sub);
      }
    }
    m = url.pathname.match(/^\/v1\/prices\/([^/]+)$/);
    if (m && req.method === "GET") {
      const id = decodeURIComponent(m[1]);
      return id === PRECO_FALSO.id ? responder(200, PRECO_FALSO) : responder(404, { error: { message: "No such price", code: "resource_missing" } });
    }
    if (req.method === "POST" && url.pathname === "/v1/billing_portal/sessions") {
      return responder(200, { id: "bps_1", url: `https://billing.stripe.test/p/${form.customer}` });
    }
    m = url.pathname.match(/^\/v1\/invoices\/([^/]+)$/);
    if (m && req.method === "GET") {
      const f = estado.faturas[decodeURIComponent(m[1])];
      return f ? responder(200, f) : responder(404, { error: { message: "No such invoice" } });
    }
    if (req.method === "GET" && url.pathname === "/v1/invoice_payments") {
      const pi = form.payment?.payment_intent;
      const fatura = estado.pagamentos[pi];
      return responder(200, { object: "list", data: fatura ? [{ invoice: fatura }] : [] });
    }
    return responder(404, { error: { message: `rota falsa sem resposta: ${req.method} ${url.pathname}` } });
  });
  await new Promise((ok) => servidor.listen(porta, "127.0.0.1", ok));
  const endereco = `http://127.0.0.1:${servidor.address().port}`;
  return { url: endereco, estado, fechar: () => new Promise((ok) => servidor.close(ok)) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [porta, chave] = process.argv.slice(2);
  const s = await iniciarStripeFalso({ chave, porta: Number(porta) });
  console.log(`stripe falso em ${s.url}`);
}
