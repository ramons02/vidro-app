import { vi } from "vitest";
import type { Grupo, Peca, ProjetoTempera } from "@/lib/projetoTempera/tipos";

export function peca(extra: Partial<Peca> = {}): Peca {
  return {
    itemId: 901,
    peca: "Folha da esquadria",
    quantidade: 4,
    larguraCm: "47.0",
    alturaCm: "109.0",
    espessuraMm: 8,
    tipoVidro: "Temperado incolor 8mm",
    lapidacao: "RETA",
    furosQuantidade: 0,
    furoDiametroMm: null,
    observacao: null,
    areaM2: "2.0492",
    erro: null,
    descontoVidroLarguraCm: "6.0",
    descontoVidroAlturaCm: "7.0",
    ...extra,
  };
}

export const AVULSO = peca({
  itemId: 902,
  peca: "Vidro avulso",
  quantidade: 1,
  larguraCm: "120.0",
  alturaCm: "190.0",
  areaM2: "2.2800",
  descontoVidroLarguraCm: null,
  descontoVidroAlturaCm: null,
});

export function grupo(extra: Partial<Grupo> = {}): Grupo {
  return {
    fornecedor: { id: 3, nome: "Vidros BH Têmpera", whatsapp: "(31) 90000-0000" },
    pecas: [peca(), AVULSO],
    areaTotalM2: "4.33",
    ...extra,
  };
}

export function projeto(extra: Partial<ProjetoTempera> = {}): ProjetoTempera {
  return {
    orcamentoId: 41,
    numero: "#0148",
    cliente: "Maria Fernandes",
    grupos: [grupo()],
    areaTotalM2: "4.33",
    itensForaDaTempera: 0,
    avisos: [],
    podeEnviar: true,
    envios: [],
    ...extra,
  };
}

export const rotaProjeto = (dados: () => ProjetoTempera | unknown, status = 200, mensagem = "Projeto para têmpera calculado.") => ({
  metodo: "GET",
  caminho: /projeto-tempera\/41$/,
  responder: () => ({ status, corpo: { mensagem, dados: dados() } }),
});

export const rotaPdf = {
  metodo: "POST",
  caminho: /projeto-tempera\/41\/pdf$/,
  responder: () => ({ status: 200, corpo: {}, bruto: new Uint8Array([37, 80, 68, 70]), tipo: "application/pdf" }),
};

export const rotaEnvio = (canal: "PDF" | "WHATSAPP" = "PDF") => ({
  metodo: "POST",
  caminho: /projeto-tempera\/41\/envios$/,
  responder: (corpo: unknown) => ({
    status: 201,
    corpo: { mensagem: "Envio registrado.", dados: { id: 7, canal: (corpo as { canal?: string })?.canal ?? canal, fornecedor: "Vidros BH Têmpera", enviadoEm: "2026-12-23T10:15:00-03:00" } },
  }),
});

export function janelaFalsa(bloqueada = false) {
  const aba = { location: { href: "" }, close: vi.fn(), opener: {} as unknown };
  const abrir = vi.spyOn(window, "open").mockImplementation(() => (bloqueada ? null : (aba as unknown as Window)));
  return { aba, abrir };
}
