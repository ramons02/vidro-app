export type TipoLancamento = "RECEITA" | "DESPESA";
export type SituacaoLancamento = "PREVISTO" | "REALIZADO";
export type SituacaoObra = "EM_ANDAMENTO" | "CONCLUIDA";

export type ReceitaMes = { mes: string; receita: string };

export type LucroObra = {
  orcamentoId: number;
  numero: string;
  cliente: string;
  descricao: string;
  receita: string;
  custo: string;
  lucro: string;
  prejuizo: boolean;
};

export type SaldoObra = {
  orcamentoId: number;
  numero: string;
  cliente: string;
  descricao: string;
  valorObra: string;
  recebido: string;
  saldo: string;
  proximoVencimento: string | null;
  vencido: boolean;
};

/** Resumo do período como a API devolve: tudo já calculado, o app só exibe. */
export type Resumo = {
  periodo: { de: string; ate: string };
  receitas: string;
  despesas: string;
  lucro: string;
  margemPercentual: string | null;
  receitaMensal: ReceitaMes[];
  lucroPorObra: LucroObra[];
  saldoPendente: SaldoObra[];
};

export type Obra = {
  orcamentoId: number;
  numero: string;
  cliente: string;
  descricao: string;
  valorTotal: string;
  situacao: SituacaoObra;
};

export type Lancamento = {
  id: number;
  orcamentoId: number;
  tipo: TipoLancamento;
  situacao: SituacaoLancamento;
  dataLancamento: string | null;
  vencimento: string | null;
  valor: string;
  descricao: string | null;
  avisos?: string[];
};

export type Totais = { receita: string; custo: string; lucro: string; recebido: string; saldo: string };

export type ObraDetalhe = { obra: Obra; totais: Totais; lancamentos: Lancamento[] };

export type LancamentoEntrada = {
  orcamentoId: number;
  tipo: TipoLancamento;
  situacao: SituacaoLancamento;
  dataLancamento: string | null;
  vencimento: string | null;
  valor: string;
  descricao: string | null;
};

export type ParcelasEntrada = {
  orcamentoId: number;
  percentualEntrada: number;
  vencimentoEntrada: string;
  vencimentoSaldo: string;
};

export const MSG_FIN = {
  semConexaoVer: "Sem conexão. Conecte-se para ver o financeiro.",
  semConexaoSalvar: "Sem conexão. Conecte-se para salvar o lançamento.",
  semConexaoExcluir: "Sem conexão. Conecte-se para excluir o lançamento.",
  semConexaoParcelas: "Sem conexão. Conecte-se para gerar as parcelas.",
  semConexaoReceber: "Sem conexão. Conecte-se para receber a parcela.",
  carregar: "Não foi possível carregar o financeiro. Tente novamente.",
  falha: "Não foi possível concluir agora. Tente novamente.",
  obra: "Informe a obra.",
  tipo: "Informe se é receita ou despesa.",
  valor: "Informe um valor válido, com até 2 casas decimais.",
  data: "Informe a data do lançamento.",
  dataFutura: "A data não pode ser futura. Use uma parcela prevista.",
  previsto: "Parcela prevista exige vencimento e só vale para receita.",
  descricao: "A descrição deve ter até 120 caracteres.",
  percentual: "O percentual da entrada deve ficar entre 1 e 99.",
  vencimentoEntrada: "Informe o vencimento da entrada.",
  vencimentoSaldo: "Informe o vencimento do restante.",
  semVencimento: "Sem vencimento definido",
  periodoInvalido: "Período inválido.",
} as const;
