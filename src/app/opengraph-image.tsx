import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

/** Imagem de compartilhar da home (1200x630): marinho e laranja da logo. */
export const alt = "SmartDayZ: plan your day with direction";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Os textos da imagem; a versão BR (src/app/br/opengraph-image.tsx) passa os dela. */
export const TEXTOS_EN = {
  titulo: "Your day, with direction.",
  texto: "Tasks sorted by the Eisenhower matrix and your energy peak. You always make the final call.",
  endereco: "smartdayz.com",
};

export default function OpengraphImage() {
  return imagemDeCompartilhar(TEXTOS_EN);
}

export async function imagemDeCompartilhar(textos: typeof TEXTOS_EN) {
  const icone = await readFile(
    join(process.cwd(), "public/icons/icon-512.png"),
  );
  const iconeSrc = `data:image/png;base64,${icone.toString("base64")}`;

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "72px 80px",
        background: "#0b1a40",
        color: "#f6f7f9",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={iconeSrc}
          width={96}
          height={96}
          alt=""
          style={{ borderRadius: 24 }}
        />
        <div style={{ display: "flex", fontSize: 48, fontWeight: 700 }}>
          SmartDayZ
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <div
          style={{
            display: "flex",
            fontSize: 76,
            fontWeight: 800,
            lineHeight: 1.1,
          }}
        >
          {textos.titulo}
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 34,
            color: "#e4e7ec",
            lineHeight: 1.4,
          }}
        >
          {textos.texto}
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <div
          style={{
            display: "flex",
            width: 64,
            height: 8,
            borderRadius: 4,
            background: "#fb7915",
          }}
        />
        <div
          style={{
            display: "flex",
            fontSize: 28,
            color: "#fb7915",
            fontWeight: 700,
          }}
        >
          {textos.endereco}
        </div>
      </div>
    </div>,
    size,
  );
}
