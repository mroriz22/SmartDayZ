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

export function emailProLiberado(args: { nome: string; app: string }) {
  const assunto = "Your SmartDayZ Pro is active";
  const primeiro = (args.nome || "").split(" ")[0] || "there";
  const html = casca(
    assunto,
    `<h1 style="font-size:22px;margin:16px 0 8px;color:#2b1200">Pro is on, ${primeiro}</h1>
<p style="line-height:1.5">We got your payment and SmartDayZ Pro is now active on your account: full history, multiple planners, energy peak report, themes, export and AI.</p>
<p style="margin:24px 0">${botao(args.app, "Open your planner")}</p>
<p style="font-size:13px;line-height:1.5;color:#7a5a45">You can cancel renewal anytime from your account in the planner. If you do, Pro stays on until the end of the period you paid for, and then your planner goes back to the free plan.</p>`,
  );
  const texto = `Pro is on, ${primeiro}\n\nWe got your payment and SmartDayZ Pro is now active on your account.\nOpen your planner: ${args.app}\n\nSmartDayZ · Made by Wanessa Ribeiro`;
  return { assunto, html, texto };
}
