import type { StatusOrcamento } from "@/lib/orcamentos/tipos";
import type { TipoAgendamento } from "@/lib/agenda/tipos";

/** Resumo da tela Início como a API devolve (HU-23). Dinheiro como texto decimal com ponto. */
export type Indicadores = {
  aprovadoNoMes: string;
  orcamentosAbertos: number;
  aReceber: string;
  obrasEmAndamento: number;
};

export type OrcamentoResumo = {
  id: number;
  numeroFormatado: string;
  clienteNome: string;
  descricao: string;
  status: StatusOrcamento;
  valorTotal: string;
};

export type CompromissoResumo = {
  id: number;
  tipo: TipoAgendamento;
  clienteNome: string;
  /** ISO 8601 com fuso. */
  dataHora: string;
};

export type ResumoInicio = {
  usuarioNome: string;
  mesReferencia: string;
  indicadores: Indicadores;
  ultimosOrcamentos: OrcamentoResumo[];
  proximosCompromissos: CompromissoResumo[];
  geradoEm: string;
};

export const MSG_INICIO = {
  falha: "Não foi possível carregar o resumo. Tente novamente.",
  semConexao: "Sem conexão",
  semResumoLocal: "Sem resumo guardado neste aparelho. Conecte-se uma vez para carregar.",
  semOrcamentos: "Nenhum orçamento ainda.",
} as const;
