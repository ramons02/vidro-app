/** Tipos e textos de contratos e recibos (HU-27). Dinheiro e percentuais circulam como texto: a API é quem calcula. */

export type Modelo = {
  id: number;
  versao: number;
  titulo: string;
  texto: string;
  entradaPercentual: string;
  prazoDiasUteis: number;
  garantiaMeses: number;
  exemplo: boolean;
  camposPermitidos: string[];
};

export type ModeloEntrada = {
  titulo: string;
  texto: string;
  entradaPercentual: number;
  prazoDiasUteis: number;
  garantiaMeses: number;
};

export type Contrato = {
  id: number;
  orcamentoId: number;
  numeroOrcamento: string;
  contratada: string;
  contratante: string;
  contratanteComplemento: string | null;
  titulo: string;
  texto: string;
  valorTotal: string;
  entradaPercentual: string;
  valorEntrada: string;
  valorRestante: string;
  prazoDiasUteis: number;
  garantiaMeses: number;
  emitidoEm: string;
  /** Só dígitos, lido do cadastro na hora. Fica apenas na memória da tela. */
  whatsappCliente: string | null;
};

export type ContratoEntrada = {
  orcamentoId: number;
  entradaPercentual: number;
  prazoDiasUteis: number;
  garantiaMeses: number;
  contratanteComplemento?: string;
};

export type Recibo = {
  id: number;
  numero: number;
  orcamentoId: number;
  numeroOrcamento: string;
  clienteNome: string;
  valor: string;
  referencia: string;
  dataRecebimento: string;
  ativo: boolean;
  whatsappCliente: string | null;
};

export type ResumoRecibos = {
  recibos: Recibo[];
  valorTotal: string;
  somaRecibos: string;
  saldoSemRecibo: string;
  valorSugerido: string;
};

export type ReciboEntrada = { orcamentoId: number; valor: string; referencia: string; dataRecebimento: string };

export const MSG_DOC = {
  semConexao: "Sem conexão. Contratos e recibos exigem conexão.",
  carregar: "Não foi possível carregar contratos e recibos. Tente novamente.",
  falha: "Não foi possível concluir. Tente novamente.",
  pdf: "Não foi possível gerar o PDF. Tente novamente.",
  semTelefone: "Cliente sem telefone cadastrado. Anexe o PDF manualmente.",
  semContrato: "Ainda não há contrato para este orçamento.",
  exemplo: "Modelo de exemplo. Revise as cláusulas antes de usar.",
  entrada: "A entrada deve ficar entre 0 e 100.",
  prazo: "O prazo deve ficar entre 1 e 365 dias úteis.",
  garantia: "A garantia deve ficar entre 0 e 120 meses.",
  complemento: "O complemento deve ter até 300 caracteres.",
  texto: "O texto do modelo deve ter de 1 a 20000 caracteres.",
  titulo: "Informe o título do modelo (até 120 caracteres).",
  valor: "Informe um valor maior que zero.",
  referencia: "Informe a referência do pagamento (até 200 caracteres).",
  dataFutura: "A data não pode ser futura.",
  dataInvalida: "Informe a data do recebimento.",
  escolha: "Escolha o orçamento aprovado.",
} as const;

export const LIMITE_TEXTO = 20000;

/** "2026-12-23" vira "23/12/2026". */
export function dataBr(iso: string): string {
  const [a, m, d] = iso.split("-");
  return `${d}/${m}/${a}`;
}
