import { afterEach, describe, expect, it, vi } from "vitest";
import { enviarPorWhatsapp, linkWhatsapp, normalizarTelefone, podeCompartilharArquivo } from "@/lib/documentos/compartilhar";

const pdf = () => new Blob(["%PDF-1.4"], { type: "application/pdf" });

afterEach(() => vi.restoreAllMocks());

function ambiente(opcoes: { toque?: number; canShare?: boolean; share?: () => Promise<void> }) {
  Object.defineProperty(navigator, "maxTouchPoints", { configurable: true, value: opcoes.toque ?? 0 });
  Object.defineProperty(navigator, "canShare", { configurable: true, value: opcoes.canShare === undefined ? undefined : () => opcoes.canShare });
  Object.defineProperty(navigator, "share", { configurable: true, value: opcoes.share });
  if (!URL.createObjectURL) URL.createObjectURL = () => "blob:x";
  if (!URL.revokeObjectURL) URL.revokeObjectURL = () => undefined;
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:x");
  return vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
}

describe("telefone e link do WhatsApp (FR-009)", () => {
  it("normaliza para dígitos com o código do país", () => {
    expect(normalizarTelefone("(31) 99999-0000")).toBe("5531999990000");
    expect(normalizarTelefone("5531999990000")).toBe("5531999990000");
    expect(normalizarTelefone("3133334444")).toBe("553133334444");
  });

  it("telefone ausente ou curto demais não vira número", () => {
    expect(normalizarTelefone(null)).toBeNull();
    expect(normalizarTelefone("")).toBeNull();
    expect(normalizarTelefone("123")).toBeNull();
  });

  it("monta o link wa.me com a mensagem codificada", () => {
    const url = linkWhatsapp("5531999990000", "Segue o contrato.");
    expect(url).toBe("https://wa.me/5531999990000?text=Segue%20o%20contrato.");
  });
});

describe("enviarPorWhatsapp", () => {
  it("usa o compartilhamento do aparelho com o arquivo quando existe", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const clique = ambiente({ toque: 5, canShare: true, share });
    expect(podeCompartilharArquivo()).toBe(true);
    const r = await enviarPorWhatsapp(pdf(), "contrato.pdf", "5531999990000", "Segue");
    expect(r).toEqual({ tipo: "compartilhado" });
    expect(share).toHaveBeenCalledTimes(1);
    expect(clique).not.toHaveBeenCalled();
  });

  it("cancelar o compartilhamento não baixa nem abre link", async () => {
    const share = vi.fn().mockRejectedValue(new DOMException("x", "AbortError"));
    const clique = ambiente({ toque: 5, canShare: true, share });
    const r = await enviarPorWhatsapp(pdf(), "contrato.pdf", "5531999990000", "Segue");
    expect(r).toEqual({ tipo: "cancelado" });
    expect(clique).not.toHaveBeenCalled();
  });

  it("sem compartilhamento com arquivo baixa o PDF e devolve o link do WhatsApp", async () => {
    const clique = ambiente({ toque: 0 });
    expect(podeCompartilharArquivo()).toBe(false);
    const r = await enviarPorWhatsapp(pdf(), "contrato.pdf", "(31) 99999-0000", "Segue o contrato.");
    expect(r).toEqual({ tipo: "link", url: "https://wa.me/5531999990000?text=Segue%20o%20contrato." });
    expect(clique).toHaveBeenCalledTimes(1);
  });

  it("cliente sem telefone: baixa o PDF e avisa", async () => {
    const clique = ambiente({ toque: 5, canShare: true, share: vi.fn() });
    const r = await enviarPorWhatsapp(pdf(), "contrato.pdf", null, "Segue");
    expect(r).toEqual({ tipo: "sem-telefone" });
    expect(clique).toHaveBeenCalledTimes(1);
  });
});
