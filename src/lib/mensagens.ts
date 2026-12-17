/** E-mails da conta com a marca do SmartDayZ (cores e logo da agenda). Sem dependências. */

const LOGO = "https://smartdayz.com/icons/icon-192.png";
const INSTAGRAM = "https://www.instagram.com/wanessa.ribeiroo/";

function casca(titulo: string, corpoHtml: string): string {
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${titulo}</title></head>
<body style="margin:0;background:#fff7f0;font-family:Arial,Helvetica,sans-serif;color:#2b1200">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#fff7f0;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#ffffff;border-radius:16px;padding:28px">
<tr><td>
<img src="${LOGO}" width="48" height="48" alt="SmartDayZ" style="display:block;border-radius:12px">
${corpoHtml}
</td></tr>
<tr><td style="border-top:1px solid #f3e3d4;padding-top:14px;font-size:12px;color:#7a5a45">SmartDayZ · <a href="${INSTAGRAM}" style="color:#7a5a45">Feito por Wanessa Ribeiro</a></td></tr>
</table>
</td></tr></table>
</body></html>`;
}

function botao(href: string, texto: string): string {
  return `<a href="${href}" style="background:#fb7915;color:#2b1200;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:999px;display:inline-block">${texto}</a>`;
}

export function emailDeSenha(link: string) {
  const assunto = "Redefinir sua senha do SmartDayZ";
  const html = casca(
    assunto,
    `<h1 style="font-size:22px;margin:16px 0 8px;color:#2b1200">Redefinir sua senha</h1>
<p style="line-height:1.5">Recebemos um pedido para trocar a senha da sua conta no SmartDayZ. Se foi você, use o botão abaixo. O link vale por 1 hora.</p>
<p style="margin:24px 0">${botao(link, "Criar nova senha")}</p>
<p style="font-size:13px;line-height:1.5;color:#7a5a45">Se você não pediu, pode ignorar este e-mail: a senha continua a mesma.</p>
<p style="font-size:12px;line-height:1.5;color:#7a5a45;word-break:break-all">Se o botão não abrir, copie este endereço: ${link}</p>`,
  );
  const texto = `Redefinir sua senha do SmartDayZ\n\nRecebemos um pedido para trocar a senha da sua conta. Se foi você, abra este link (vale por 1 hora):\n${link}\n\nSe você não pediu, ignore este e-mail: a senha continua a mesma.\n\nSmartDayZ · Feito por Wanessa Ribeiro`;
  return { assunto, html, texto };
}

export function emailProLiberado(args: { nome: string; app: string }) {
  const assunto = "Seu SmartDayZ Pro está liberado";
  const primeiro = (args.nome || "").split(" ")[0] || "tudo bem";
  const html = casca(
    assunto,
    `<h1 style="font-size:22px;margin:16px 0 8px;color:#2b1200">Pro liberado, ${primeiro}</h1>
<p style="line-height:1.5">Recebemos o seu pagamento e o SmartDayZ Pro já está ativo na sua conta: histórico completo, várias agendas, relatório do pico, temas, export e a IA.</p>
<p style="margin:24px 0">${botao(args.app, "Abrir a agenda")}</p>
<p style="font-size:13px;line-height:1.5;color:#7a5a45">Quando o mês acabar, o Pro para sozinho e a agenda continua no plano grátis. Para cancelar a renovação, é só entrar na sua conta.</p>`,
  );
  const texto = `Pro liberado, ${primeiro}\n\nRecebemos o seu pagamento e o SmartDayZ Pro já está ativo na sua conta.\nAbrir a agenda: ${args.app}\n\nSmartDayZ · Feito por Wanessa Ribeiro`;
  return { assunto, html, texto };
}
