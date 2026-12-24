/** Faturamento do MEI como a API devolve (HU-31). Dinheiro como texto decimal com ponto; a API faz todo o cálculo. */
export type AvisoLimite = "NENHUM" | "ATENCAO" | "ULTRAPASSADO";

export type Faturamento = {
  ano: number;
  /** Recebido no ano (financeiro) mais as vendas feitas fora do sistema. */
  faturamento: string;
  /** Limite efetivo: o anual, ou o proporcional no ano de abertura. */
  limite: string;
  limiteAnual: string;
  /** Meses do limite proporcional no ano de abertura; nulo com o limite anual cheio. */
  mesesProporcionais: number | null;
  /** Uma casa, por exemplo "43.2". */
  percentual: string;
  restante: string;
  excedente: string;
  aviso: AvisoLimite;
  /** Ano do limite usado quando o ano consultado não tem o seu vigente. */
  limiteHerdadoDe: number | null;
  /** AAAA-MM-DD da vigência do limite usado, se tiver. */
  vigenciaInicio: string | null;
};

export type VendaExterna = {
  id: number;
  /** AAAA-MM-DD. */
  data: string;
  valor: string;
  descricao: string;
};

export type VendaEntrada = { data: string; valor: string; descricao: string };

export type ConfiguracaoMei = { dataAbertura: string | null };

export const MSG_FAT = {
  atencao: "Atenção: o faturamento passou de 80% do limite do MEI.",
  ultrapassado: "Limite do MEI ultrapassado. Fale com a contadora.",
  interno: "Acompanhamento interno. A apuração oficial é da contadora.",
  criterio: "Conta o que foi recebido no ano e as vendas feitas fora do sistema.",
  semConexao: "Sem conexão. Conecte-se para ver ou alterar o faturamento.",
  semConexaoVer: "Sem conexão",
  semCopia: "Sem faturamento guardado neste aparelho. Conecte-se uma vez para carregar.",
  falha: "Não foi possível carregar o faturamento. Tente novamente.",
  falhaSalvar: "Não foi possível concluir agora. Tente novamente.",
  duplicidade: "Não lance aqui uma venda que já tem orçamento aprovado no sistema, para não contar duas vezes.",
  valor: "Informe um valor maior que zero.",
  dataFutura: "A data não pode ser futura.",
  data: "Informe a data da venda.",
  descricao: "Informe a descrição (até 120 caracteres).",
  vigencia: "A vigência deve estar dentro do ano do limite.",
  abertura: "Informe uma data de abertura válida.",
} as const;
