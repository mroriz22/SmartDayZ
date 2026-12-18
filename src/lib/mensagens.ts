/**
 * E-mails da conta com a marca do SmartDayZ (cores e logo da agenda), em inglês ou, para a
 * versão BR (smartdayz.com/br), em português. Sem dependências.
 */
import type { Lingua } from "./lingua";

const LOGO = "https://smartdayz.com/icons/icon-192.png";
const INSTAGRAM = "https://www.instagram.com/wanessa.ribeiroo/";

function casca(titulo: string, corpoHtml: string, lingua: Lingua = "en"): string {
  const feitoPor = lingua === "pt" ? "Feito por Wanessa Ribeiro" : "Made by Wanessa Ribeiro";
  return `<!doctype html>
<html lang="${lingua === "pt" ? "pt-BR" : "en"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${titulo}</title></head>
<body style="margin:0;background:#fff7f0;font-family:Arial,Helvetica,sans-serif;color:#2b1200">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#fff7f0;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#ffffff;border-radius:16px;padding:28px">
<tr><td>
<img src="${LOGO}" width="48" height="48" alt="SmartDayZ" style="display:block;border-radius:12px">
${corpoHtml}
</td></tr>
<tr><td style="border-top:1px solid #f3e3d4;padding-top:14px;font-size:12px;color:#7a5a45">SmartDayZ · <a href="${INSTAGRAM}" style="color:#7a5a45">${feitoPor}</a></td></tr>
</table>
</td></tr></table>
</body></html>`;
}

function botao(href: string, texto: string): string {
  return `<a href="${href}" style="background:#fb7915;color:#2b1200;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:999px;display:inline-block">${texto}</a>`;
}

export function emailDeSenha(link: string, lingua: Lingua = "en") {
  if (lingua === "pt") {
    const assunto = "Crie uma senha nova no SmartDayZ";
    const html = casca(
      assunto,
      `<h1 style="font-size:22px;margin:16px 0 8px;color:#2b1200">Crie uma senha nova</h1>
<p style="line-height:1.5">Recebemos um pedido para trocar a senha da sua conta no SmartDayZ. Se foi você, use o botão abaixo. O link vale por 1 hora.</p>
<p style="margin:24px 0">${botao(link, "Criar senha nova")}</p>
<p style="font-size:13px;line-height:1.5;color:#7a5a45">Se não foi você, pode ignorar este e-mail. Sua senha continua a mesma.</p>
<p style="font-size:12px;line-height:1.5;color:#7a5a45;word-break:break-all">Se o botão não abrir, copie este endereço: ${link}</p>`,
      "pt",
    );
    const texto = `Crie uma senha nova no SmartDayZ\n\nRecebemos um pedido para trocar a senha da sua conta. Se foi você, abra este link (vale por 1 hora):\n${link}\n\nSe não foi você, ignore este e-mail. Sua senha continua a mesma.\n\nSmartDayZ · Feito por Wanessa Ribeiro`;
    return { assunto, html, texto };
  }
  const assunto = "Reset your SmartDayZ password";
  const html = casca(
    assunto,
    `<h1 style="font-size:22px;margin:16px 0 8px;color:#2b1200">Reset your password</h1>
<p style="line-height:1.5">We got a request to change the password for your SmartDayZ account. If it was you, use the button below. The link is valid for 1 hour.</p>
<p style="margin:24px 0">${botao(link, "Create a new password")}</p>
<p style="font-size:13px;line-height:1.5;color:#7a5a45">If you didn't ask for this, you can ignore this email. Your password stays the same.</p>
<p style="font-size:12px;line-height:1.5;color:#7a5a45;word-break:break-all">If the button doesn't work, copy this address: ${link}</p>`,
  );
  const texto = `Reset your SmartDayZ password\n\nWe got a request to change the password for your account. If it was you, open this link (valid for 1 hour):\n${link}\n\nIf you didn't ask for this, ignore this email. Your password stays the same.\n\nSmartDayZ · Made by Wanessa Ribeiro`;
  return { assunto, html, texto };
}

/** Nome vindo do cadastro vai escapado no HTML. */
function escapar(texto: string): string {
  return texto.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
}

function primeiroNome(nome: string): string {
  return (nome || "").trim().split(/\s+/)[0] || "there";
}

const P = 'style="line-height:1.5"';
const MIUDO = 'style="font-size:13px;line-height:1.5;color:#7a5a45"';
const H1 = 'style="font-size:22px;margin:16px 0 8px;color:#2b1200"';
const COMO_CANCELAR = "open your planner, tap PRO at the top, and choose Cancel trial";

const COMO_CANCELAR_PT = "abra a sua agenda, toque em PRO no topo e escolha Cancelar o teste";

function primeiroNomePt(nome: string): string {
  return (nome || "").trim().split(/\s+/)[0] || "";
}

/** "Oi, Ana" ou só "Oi" (sem nome na conta). */
function oi(nome: string): string {
  const n = primeiroNomePt(nome);
  return n ? `Oi, ${n}` : "Oi";
}

export function emailProLiberado(args: { nome: string; app: string; depoisDoTeste?: boolean; lingua?: Lingua }) {
  if (args.lingua === "pt") {
    const assunto = "Seu SmartDayZ Pro está ativo";
    const abertura = args.depoisDoTeste
      ? "O seu teste grátis acabou e a primeira cobrança passou. O SmartDayZ Pro continua ligado: histórico completo, várias agendas, relatório do pico de energia, temas, exportação e IA."
      : "Recebemos o seu pagamento e o SmartDayZ Pro já está ativo na sua conta: histórico completo, várias agendas, relatório do pico de energia, temas, exportação e IA.";
    const html = casca(
      assunto,
      `<h1 ${H1}>Pro ligado${primeiroNomePt(args.nome) ? `, ${escapar(primeiroNomePt(args.nome))}` : ""}</h1>
<p ${P}>${abertura}</p>
<p style="margin:24px 0">${botao(args.app, "Abrir a agenda")}</p>
<p ${MIUDO}>Você cancela a renovação quando quiser, na sua conta dentro da agenda. O Pro continua até o fim do período pago e depois a agenda volta para o plano grátis.</p>`,
      "pt",
    );
    const texto = `${oi(args.nome)}!\n\n${abertura}\nAbrir a agenda: ${args.app}\n\nSmartDayZ · Feito por Wanessa Ribeiro`;
    return { assunto, html, texto };
  }
  const assunto = "Your SmartDayZ Pro is active";
  const primeiro = primeiroNome(args.nome);
  const abertura = args.depoisDoTeste
    ? "Your free trial ended and your first payment went through. SmartDayZ Pro stays on: full history, multiple planners, energy peak report, themes, export and AI."
    : "We got your payment and SmartDayZ Pro is now active on your account: full history, multiple planners, energy peak report, themes, export and AI.";
  const html = casca(
    assunto,
    `<h1 ${H1}>Pro is on, ${escapar(primeiro)}</h1>
<p ${P}>${abertura}</p>
<p style="margin:24px 0">${botao(args.app, "Open your planner")}</p>
<p ${MIUDO}>You can cancel renewal anytime from your account in the planner. If you do, Pro stays on until the end of the period you paid for, and then your planner goes back to the free plan.</p>`,
  );
  const texto = `Pro is on, ${primeiro}\n\n${abertura}\nOpen your planner: ${args.app}\n\nSmartDayZ · Made by Wanessa Ribeiro`;
  return { assunto, html, texto };
}

/**
 * Começo do teste grátis com cartão: até quando vai, quanto custa depois e como cancelar sem
 * pagar (é a confirmação que as leis de renovação automática dos EUA pedem).
 */
export function emailTesteComecou(args: { nome: string; app: string; fimDoTeste: string; preco: string | null; lingua?: Lingua }) {
  if (args.lingua === "pt") {
    const assunto = "Seu teste grátis do SmartDayZ começou";
    const valor = args.preco ? `cobrado em ${args.preco}` : "cobrado no valor mensal do Pro";
    const cobranca = `Nada é cobrado no cartão durante o teste. Em ${args.fimDoTeste} o teste acaba e o cartão é ${valor}, todo mês, até você cancelar. Antes dessa primeira cobrança mandamos um e-mail para lembrar.`;
    const cancelar = `Mudou de ideia? Cancele antes de ${args.fimDoTeste} e você não paga nada: ${COMO_CANCELAR_PT}. O Pro continua até o fim do teste.`;
    const html = casca(
      assunto,
      `<h1 ${H1}>Seu teste grátis começou${primeiroNomePt(args.nome) ? `, ${escapar(primeiroNomePt(args.nome))}` : ""}</h1>
<p ${P}>O SmartDayZ Pro está liberado na sua conta até ${args.fimDoTeste}: histórico completo, várias agendas, relatório do pico de energia, temas, exportação e IA.</p>
<p ${P}>${cobranca}</p>
<p style="margin:24px 0">${botao(args.app, "Abrir a agenda")}</p>
<p ${MIUDO}>${cancelar}</p>`,
      "pt",
    );
    const texto = `${oi(args.nome)}!\n\nO SmartDayZ Pro está liberado até ${args.fimDoTeste}.\n${cobranca}\n\n${cancelar}\n\nAbrir a agenda: ${args.app}\n\nSmartDayZ · Feito por Wanessa Ribeiro`;
    return { assunto, html, texto };
  }
  const assunto = "Your SmartDayZ free trial has started";
  const primeiro = primeiroNome(args.nome);
  const valor = args.preco ? `charged ${args.preco}` : "charged the monthly Pro price";
  const cobranca = `Your card won't be charged during the trial. On ${args.fimDoTeste}, the trial ends and your card is ${valor}, then every month until you cancel. We'll email you a reminder before that first charge.`;
  const cancelar = `Changed your mind? Cancel before ${args.fimDoTeste} and you won't be charged: ${COMO_CANCELAR}. Pro stays on until the trial ends.`;
  const html = casca(
    assunto,
    `<h1 ${H1}>Your free trial is on, ${escapar(primeiro)}</h1>
<p ${P}>SmartDayZ Pro is unlocked on your account until ${args.fimDoTeste}: full history, multiple planners, energy peak report, themes, export and AI.</p>
<p ${P}>${cobranca}</p>
<p style="margin:24px 0">${botao(args.app, "Open your planner")}</p>
<p ${MIUDO}>${cancelar}</p>`,
  );
  const texto = `Your free trial is on, ${primeiro}\n\nSmartDayZ Pro is unlocked until ${args.fimDoTeste}.\n${cobranca}\n\n${cancelar}\n\nOpen your planner: ${args.app}\n\nSmartDayZ · Made by Wanessa Ribeiro`;
  return { assunto, html, texto };
}

/** Aviso antes da primeira cobrança, quando o provedor diz que o teste está acabando. */
export function emailTesteAcabando(args: { nome: string; app: string; fimDoTeste: string; preco: string | null; lingua?: Lingua }) {
  if (args.lingua === "pt") {
    const assunto = "Seu teste grátis do SmartDayZ está acabando";
    const valor = args.preco ? `cobrado em ${args.preco}` : "cobrado no valor mensal do Pro";
    const lembrete = `${oi(args.nome)}, passando para lembrar: o seu teste grátis acaba em ${args.fimDoTeste}. Nesse dia o cartão é ${valor} pelo SmartDayZ Pro, e depois todo mês, até você cancelar.`;
    const ficar = "Quer continuar no Pro? Não precisa fazer nada.";
    const cancelar = `Não é para você? Cancele antes de ${args.fimDoTeste} e você não paga nada: ${COMO_CANCELAR_PT}.`;
    const html = casca(
      assunto,
      `<h1 ${H1}>Seu teste grátis acaba em ${args.fimDoTeste}</h1>
<p ${P}>${escapar(lembrete)}</p>
<p ${P}>${ficar}</p>
<p ${P}>${cancelar}</p>
<p style="margin:24px 0">${botao(args.app, "Abrir a agenda")}</p>`,
      "pt",
    );
    const texto = `${lembrete}\n\n${ficar}\n${cancelar}\n\nAbrir a agenda: ${args.app}\n\nSmartDayZ · Feito por Wanessa Ribeiro`;
    return { assunto, html, texto };
  }
  const assunto = "Your SmartDayZ free trial ends soon";
  const primeiro = primeiroNome(args.nome);
  const valor = args.preco ? `charged ${args.preco}` : "charged the monthly Pro price";
  const lembrete = `Hi ${primeiro}, a quick reminder: your free trial ends on ${args.fimDoTeste}. That day your card will be ${valor} for SmartDayZ Pro, then every month until you cancel.`;
  const ficar = "Want to keep Pro? You don't need to do anything.";
  const cancelar = `Not for you? Cancel before ${args.fimDoTeste} and you won't be charged: ${COMO_CANCELAR}.`;
  const html = casca(
    assunto,
    `<h1 ${H1}>Your free trial ends on ${args.fimDoTeste}</h1>
<p ${P}>${escapar(lembrete)}</p>
<p ${P}>${ficar}</p>
<p ${P}>${cancelar}</p>
<p style="margin:24px 0">${botao(args.app, "Open your planner")}</p>`,
  );
  const texto = `${lembrete}\n\n${ficar}\n${cancelar}\n\nOpen your planner: ${args.app}\n\nSmartDayZ · Made by Wanessa Ribeiro`;
  return { assunto, html, texto };
}
