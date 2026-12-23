import { imagemDeCompartilhar } from "../opengraph-image";

/** Imagem de compartilhar da versão BR: a mesma da home, com o texto em português. */
export const alt = "SmartDayZ: planeje seu dia com direção";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImageBr() {
  return imagemDeCompartilhar({
    titulo: "Seu dia, com direção.",
    texto: "Tarefas organizadas pela matriz de Eisenhower e pelo seu pico de energia. A decisão final é sempre sua.",
    endereco: "smartdayz.com/br",
  });
}
