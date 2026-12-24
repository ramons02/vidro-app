/** Faturamento do MEI como a API devolve (HU-31). Dinheiro como texto decimal com ponto; a API faz todo o cálculo. */
export type AvisoLimite = "NENHUM" | "ATENCAO" | "ULTRAPASSADO";

export type Faturamento = {
  ano: number;
  faturamento: string;
  limite: string;
  /** Uma casa, por exemplo "43.2". */
  percentual: string;
  restante: string;
  excedente: string;
  aviso: AvisoLimite;
  semDataConclusao: { quantidade: number; valor: string };
  /** Ano do limite usado quando o ano consultado não tem o seu. */
  limiteHerdadoDe: number | null;
};

export type VendaExterna = {
  id: number;
  /** AAAA-MM-DD. */
  data: string;
  valor: string;
  descricao: string;
};

export type VendaEntrada = { data: string; valor: string; descricao: string };

export const MSG_FAT = {
  atencao: "Atenção: o faturamento passou de 80% do limite do MEI.",
  ultrapassado: "Limite do MEI ultrapassado. Fale com a contadora.",
  interno: "Acompanhamento interno. A apuração oficial é da contadora.",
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
} as const;
