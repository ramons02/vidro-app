export const MSG_FOTO = "Envie uma foto JPG ou PNG de até 2 MB.";
export const LIMITE_BYTES = 2 * 1024 * 1024;
export const LADO_MAX_PX = 1600;
/** Arquivo original maior que isto nem é aberto: a redução consumiria memória demais em aparelho de entrada. */
const ORIGINAL_MAX_BYTES = 40 * 1024 * 1024;
const TIPOS = ["image/jpeg", "image/png"];

type Arquivo = { type: string; size: number };

/** Confere no aparelho o tipo e o tamanho do arquivo escolhido; o servidor confere de novo o conteúdo. */
export function conferirArquivo(a: Arquivo): string | null {
  return TIPOS.includes(a.type) && a.size > 0 && a.size <= ORIGINAL_MAX_BYTES ? null : MSG_FOTO;
}

/** Confere o arquivo já reduzido: no máximo 2 MB (FR-008). */
export function conferirReduzida(a: Arquivo): string | null {
  return a.size > 0 && a.size <= LIMITE_BYTES ? null : MSG_FOTO;
}

export function dimensoesReduzidas(largura: number, altura: number) {
  const maior = Math.max(largura, altura);
  if (maior <= LADO_MAX_PX) return { largura, altura };
  const f = LADO_MAX_PX / maior;
  return { largura: Math.round(largura * f), altura: Math.round(altura * f) };
}

/**
 * Orienta pela informação da câmera e reduz para no máximo 1600 px no maior lado, regravando a imagem no canvas
 * (o que também descarta os metadados). JPG continua JPG e PNG continua PNG.
 */
export async function reduzirFoto(arquivo: File): Promise<Blob> {
  const imagem = await createImageBitmap(arquivo, { imageOrientation: "from-image" });
  const { largura, altura } = dimensoesReduzidas(imagem.width, imagem.height);
  const canvas = document.createElement("canvas");
  canvas.width = largura;
  canvas.height = altura;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.drawImage(imagem, 0, 0, largura, altura);
  imagem.close();
  const tipo = arquivo.type === "image/png" ? "image/png" : "image/jpeg";
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, tipo, 0.85));
  if (!blob) throw new Error("canvas");
  return blob;
}
