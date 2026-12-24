import { entregarArquivo } from "@/lib/entregarArquivo";

/** Só dígitos; com 10 ou 11 dígitos acrescenta o 55 do Brasil. Telefone que não serve vira nulo. */
export function normalizarTelefone(telefone: string | null | undefined): string | null {
  const d = (telefone ?? "").replace(/\D/g, "");
  if (d.length === 10 || d.length === 11) return `55${d}`;
  if ((d.length === 12 || d.length === 13) && d.startsWith("55")) return d;
  return null;
}

export function linkWhatsapp(telefone: string, mensagem: string): string {
  return `https://wa.me/${telefone}?text=${encodeURIComponent(mensagem)}`;
}

/** Aparelho de toque que aceita compartilhar arquivo PDF. */
export function podeCompartilharArquivo(): boolean {
  if (navigator.maxTouchPoints <= 0 || typeof navigator.canShare !== "function" || typeof navigator.share !== "function") return false;
  return navigator.canShare({ files: [new File([""], "x.pdf", { type: "application/pdf" })] });
}

export type ResultadoEnvio =
  | { tipo: "compartilhado" }
  | { tipo: "cancelado" }
  | { tipo: "sem-telefone" }
  | { tipo: "link"; url: string };

/**
 * Envio do PDF ao cliente (FR-009). Sem telefone, baixa o PDF. Com compartilhamento de arquivo no aparelho,
 * anexa o PDF; do contrário baixa o PDF e devolve o link do WhatsApp com o telefone e uma mensagem curta.
 * Nenhum link público do documento é criado.
 */
export async function enviarPorWhatsapp(blob: Blob, nome: string, telefone: string | null | undefined, mensagem: string): Promise<ResultadoEnvio> {
  const numero = normalizarTelefone(telefone);
  if (numero === null) {
    await entregarArquivo(blob, nome, false);
    return { tipo: "sem-telefone" };
  }
  if (podeCompartilharArquivo()) {
    const r = await entregarArquivo(blob, nome, true);
    return r === "cancelado" ? { tipo: "cancelado" } : { tipo: "compartilhado" };
  }
  await entregarArquivo(blob, nome, false);
  return { tipo: "link", url: linkWhatsapp(numero, mensagem) };
}
