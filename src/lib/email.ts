/**
 * Envio de e-mail por SMTP, sem biblioteca (o lockfile do repo segue como está).
 * Variáveis: SMTP_HOST, SMTP_PORT (465 ou 587; 465 usa TLS desde o início, 587 faz STARTTLS),
 * SMTP_SECURE=true força TLS desde o início, SMTP_USER, SMTP_PASS, SMTP_FROM (opcional).
 * Sem SMTP_HOST, enviarEmail lança SemSmtp e quem chamou decide o que mostrar.
 */
import { connect as tcpConnect, type Socket } from "node:net";
import { connect as tlsConnect, type TLSSocket } from "node:tls";
import { randomUUID } from "node:crypto";

export class SemSmtp extends Error {}

type Config = {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
};

export function configSmtp(): Config | null {
  const host = process.env.SMTP_HOST?.trim();
  if (!host) return null;
  const port = Number(process.env.SMTP_PORT) || 587;
  // 465 é TLS desde o início (o Gmail da Lab2AppZ); 587 sobe para TLS pelo STARTTLS.
  const secure = process.env.SMTP_SECURE?.trim().toLowerCase() === "true" || port === 465;
  const user = process.env.SMTP_USER?.trim() ?? "";
  return {
    host,
    port,
    secure,
    user,
    pass: process.env.SMTP_PASS ?? "",
    from: process.env.SMTP_FROM?.trim() || `SmartDayZ <${user}>`,
  };
}

type Resposta = { codigo: number; linhas: string[] };

class Conexao {
  private buf = "";
  private acumulando: string[] = [];
  private pendentes: Resposta[] = [];
  private esperas: Array<{ ok: (r: Resposta) => void; falha: (e: Error) => void }> = [];
  private caiu: Error | null = null;

  readonly sock: Socket | TLSSocket;

  constructor(sock: Socket | TLSSocket) {
    this.sock = sock;
    sock.setEncoding("utf8");
    sock.setTimeout(25_000, () => sock.destroy(new Error("SMTP sem resposta")));
    sock.on("data", (pedaco: string) => {
      this.buf += pedaco;
      this.processar();
    });
    sock.on("error", (e) => this.cair(e));
    sock.on("close", () => this.cair(new Error("conexão SMTP fechou")));
  }

  private processar() {
    let i = this.buf.indexOf("\n");
    while (i >= 0) {
      const linha = this.buf.slice(0, i).replace(/\r$/, "");
      this.buf = this.buf.slice(i + 1);
      this.acumulando.push(linha);
      const m = /^(\d{3})( |$)/.exec(linha);
      if (m && (linha.length === 3 || linha[3] === " ")) {
        const resposta = { codigo: Number(m[1]), linhas: this.acumulando };
        this.acumulando = [];
        const espera = this.esperas.shift();
        if (espera) espera.ok(resposta);
        else this.pendentes.push(resposta);
      }
      i = this.buf.indexOf("\n");
    }
  }

  private cair(e: Error) {
    if (this.caiu) return;
    this.caiu = e;
    for (const espera of this.esperas.splice(0)) espera.falha(e);
  }

  ler(): Promise<Resposta> {
    const pronta = this.pendentes.shift();
    if (pronta) return Promise.resolve(pronta);
    if (this.caiu) return Promise.reject(this.caiu);
    return new Promise((ok, falha) => this.esperas.push({ ok, falha }));
  }

  escrever(linha: string) {
    this.sock.write(`${linha}\r\n`);
  }

  /** Manda um comando e confere o código de resposta. A linha nunca vai para o erro (pode ter senha). */
  async comando(linha: string, aceitos: number[], rotulo = linha.split(" ")[0]): Promise<Resposta> {
    this.escrever(linha);
    const r = await this.ler();
    if (!aceitos.includes(r.codigo)) throw new Error(`SMTP recusou ${rotulo} (código ${r.codigo})`);
    return r;
  }

  fechar() {
    this.sock.end();
  }
}

function abrir(cfg: Config): Promise<Conexao> {
  return new Promise((ok, falha) => {
    if (cfg.secure) {
      const s = tlsConnect({ host: cfg.host, port: cfg.port, servername: cfg.host }, () => ok(new Conexao(s)));
      s.once("error", falha);
    } else {
      const s = tcpConnect({ host: cfg.host, port: cfg.port }, () => ok(new Conexao(s)));
      s.once("error", falha);
    }
  });
}

/** Troca o socket simples por TLS (STARTTLS). */
function subirTls(sock: Socket, host: string): Promise<Conexao> {
  return new Promise((ok, falha) => {
    const s = tlsConnect({ socket: sock, servername: host }, () => ok(new Conexao(s)));
    s.once("error", falha);
  });
}

const b64 = (texto: string) => Buffer.from(texto, "utf8").toString("base64");

function cabecalhoUtf(texto: string) {
  return `=?UTF-8?B?${b64(texto)}?=`;
}

function corpoEmBase64(texto: string) {
  return (b64(texto).match(/.{1,76}/g) ?? []).join("\r\n");
}

function endereco(from: string) {
  const m = /<([^>]+)>/.exec(from);
  return (m ? m[1] : from).trim();
}

function montarMensagem(cfg: Config, para: string, assunto: string, html: string, texto: string) {
  const fronteira = `smartdayz-${randomUUID()}`;
  const dominio = endereco(cfg.from).split("@")[1] ?? "smartdayz.com";
  return [
    `From: ${cfg.from.includes("<") ? cfg.from : `SmartDayZ <${cfg.from}>`}`,
    `To: ${para}`,
    `Subject: ${cabecalhoUtf(assunto)}`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${randomUUID()}@${dominio}>`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${fronteira}"`,
    "",
    `--${fronteira}`,
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    corpoEmBase64(texto),
    `--${fronteira}`,
    'Content-Type: text/html; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    corpoEmBase64(html),
    `--${fronteira}--`,
    "",
  ].join("\r\n");
}

/** Envia uma mensagem. Lança SemSmtp sem configuração; outros erros de rede ou recusa também lançam. */
export async function enviarEmail(args: { para: string; assunto: string; html: string; texto: string }): Promise<void> {
  const para = args.para;
  const cfg = configSmtp();
  if (!cfg) throw new SemSmtp("SMTP não configurado");
  let conexao = await abrir(cfg);
  try {
    const saudacao = await conexao.ler();
    if (saudacao.codigo !== 220) throw new Error(`SMTP não cumprimentou (código ${saudacao.codigo})`);
    const dominioDoCliente = "smartdayz.com";
    let r = await conexao.comando(`EHLO ${dominioDoCliente}`, [250], "EHLO");
    if (!cfg.secure && r.linhas.some((l) => /STARTTLS/i.test(l))) {
      await conexao.comando("STARTTLS", [220], "STARTTLS");
      const sock = conexao.sock as Socket;
      conexao = await subirTls(sock, cfg.host);
      r = await conexao.comando(`EHLO ${dominioDoCliente}`, [250], "EHLO");
    }
    if (cfg.user) {
      await conexao.comando("AUTH LOGIN", [334], "AUTH");
      await conexao.comando(b64(cfg.user), [334], "usuário");
      await conexao.comando(b64(cfg.pass), [235], "senha");
    }
    await conexao.comando(`MAIL FROM:<${endereco(cfg.from)}>`, [250], "MAIL");
    await conexao.comando(`RCPT TO:<${para}>`, [250, 251], "RCPT");
    await conexao.comando("DATA", [354], "DATA");
    const corpo = montarMensagem(cfg, para, args.assunto, args.html, args.texto)
      .split("\r\n")
      .map((l) => (l.startsWith(".") ? `.${l}` : l))
      .join("\r\n");
    conexao.sock.write(`${corpo}\r\n.\r\n`);
    const aceito = await conexao.ler();
    if (aceito.codigo !== 250) throw new Error(`SMTP recusou a mensagem (código ${aceito.codigo})`);
    conexao.escrever("QUIT");
  } finally {
    conexao.fechar();
  }
}
