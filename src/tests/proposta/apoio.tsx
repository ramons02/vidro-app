import { vi } from "vitest";
import { gravarRascunho, novoRascunho } from "@/lib/orcamentos/local";
import type { OrcamentoLocal, StatusOrcamento } from "@/lib/orcamentos/tipos";
import { dto, ENVIO, propostaApi, semearCopias, semearParametros } from "../orcamento/apoio";

/** Rascunho já gravado no servidor (id 41), com as cópias de clientes, materiais e parâmetros no aparelho. */
export function semearSincronizado(status: StatusOrcamento = "RASCUNHO", extra: Partial<OrcamentoLocal> = {}): OrcamentoLocal {
  semearCopias();
  semearParametros();
  const o = novoRascunho({
    clienteId: 12,
    clienteNome: "Maria Fernandes",
    descricao: "Box de banheiro",
    percentualInstalacao: "15",
    validadeDias: "15",
    item: { materialId: 2, larguraCm: "120,0", alturaCm: "190,0", quantidade: "1" },
  });
  const r: OrcamentoLocal = {
    ...o,
    idServidor: 41,
    versao: 1,
    numeroFormatado: "#0148",
    status,
    sincronizado: true,
    servidor: dto({ idLocal: o.idLocal, status }),
    ...extra,
  };
  gravarRascunho(r);
  return r;
}

export const ROTAS_PROPOSTA = (status: StatusOrcamento = "RASCUNHO") => [
  { metodo: "GET", caminho: /orcamentos\/41\/proposta$/, responder: () => ({ status: 200, corpo: { dados: propostaApi({ status }) } }) },
  { metodo: "GET", caminho: /orcamentos\/41$/, responder: () => ({ status: 200, corpo: { dados: dto({ status }) } }) },
];

export const ROTA_ENVIO = { metodo: "POST", caminho: /orcamentos\/41\/enviar$/, responder: () => ({ status: 200, corpo: { mensagem: "Proposta pronta para envio.", dados: ENVIO } }) };

export const ROTA_PDF = {
  metodo: "GET",
  caminho: /orcamentos\/41\/proposta\.pdf$/,
  responder: () => ({ status: 200, corpo: {}, bruto: new Uint8Array([37, 80, 68, 70]), tipo: "application/pdf" }),
};

/** Janela do WhatsApp falsa: `window.open` devolve um objeto cuja localização se pode conferir. */
export function janelaFalsa(bloqueada = false) {
  const aba = { location: { href: "" }, close: vi.fn(), opener: {} as unknown };
  const abrir = vi.spyOn(window, "open").mockImplementation(() => (bloqueada ? null : (aba as unknown as Window)));
  return { aba, abrir };
}
