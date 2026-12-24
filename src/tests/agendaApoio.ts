import type { Agendamento } from "@/lib/agenda/tipos";
import type { ResumoOrcamento } from "@/lib/orcamentos/tipos";
import { cli } from "./orcamento/apoio";

export const CLIENTES_AGENDA = [
  cli(5, "Ana Paula Lima", { endereco: "Rua das Acácias, 120", cidade: "Belo Horizonte" }),
  cli(7, "Carlos Lima"),
  cli(9, "Antiga Ltda", { ativo: false, endereco: "Rua Velha, 1" }),
];

export function compromisso(id: number, extra: Partial<Agendamento> = {}): Agendamento {
  return {
    id,
    tipo: "MEDICAO",
    cliente: { id: 5, nome: "Ana Paula Lima" },
    orcamento: null,
    data: "2026-12-30",
    hora: "14:00",
    endereco: "Rua das Acácias, 120, Belo Horizonte",
    observacao: null,
    situacao: "AGENDADO",
    rotuloDia: null,
    ...extra,
  };
}

/** Três compromissos do cenário 1 da spec: hoje 14:00, amanhã 08:30 e dia 25 às 10:00 (hoje é 23/12/2026). */
export const TRES = [
  compromisso(1, { data: "2026-12-23", hora: "14:00", rotuloDia: "HOJE" }),
  compromisso(2, { tipo: "INSTALACAO", data: "2026-12-24", hora: "08:30", rotuloDia: "AMANHA", cliente: { id: 7, nome: "Carlos Lima" }, endereco: "Av. Brasil, 50" }),
  compromisso(3, { data: "2026-12-25", hora: "10:00" }),
];

export function resumoOrc(id: number, numeroFormatado: string, clienteNome: string, status: ResumoOrcamento["status"]): ResumoOrcamento {
  return {
    id,
    idLocal: `00000000-0000-4000-8000-0000000000${id}`,
    numero: id,
    numeroFormatado,
    clienteNome,
    descricao: "Janela",
    valorTotal: "1000.00",
    status,
    enviadoEm: null,
    decididoEm: null,
    assinado: false,
    atualizadoEm: "2026-12-20T10:00:00Z",
  };
}

export const ORCAMENTOS_AGENDA = [
  resumoOrc(144, "#0144", "Ana Paula Lima", "APROVADO"),
  resumoOrc(150, "#0150", "Ana Paula Lima", "ENVIADO"),
  resumoOrc(160, "#0160", "Ana Paula Lima Souza", "APROVADO"),
];

export function paginaOrc(itens = ORCAMENTOS_AGENDA) {
  return { itens, pagina: 0, tamanho: 50, total: itens.length };
}
