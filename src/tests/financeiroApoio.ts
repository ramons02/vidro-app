import type { Lancamento, Obra, ObraDetalhe, Resumo } from "@/lib/financeiro/tipos";

/** Caso de referência do contrato da HU-19, com valores fictícios. */
export function resumo(extra: Partial<Resumo> = {}): Resumo {
  return {
    periodo: { de: "2026-12-01", ate: "2026-12-31" },
    receitas: "38450.00",
    despesas: "21900.00",
    lucro: "16550.00",
    margemPercentual: "43.0",
    receitaMensal: [
      { mes: "2026-07", receita: "4000.00" },
      { mes: "2026-08", receita: "5500.00" },
      { mes: "2026-09", receita: "4800.00" },
      { mes: "2026-10", receita: "7000.00" },
      { mes: "2026-11", receita: "0.00" },
      { mes: "2026-12", receita: "9000.00" },
    ],
    lucroPorObra: [
      { orcamentoId: 147, numero: "#0147", cliente: "Construtora Alfa", descricao: "Sacada", receita: "12400.00", custo: "7100.00", lucro: "5300.00", prejuizo: false },
      { orcamentoId: 145, numero: "#0145", cliente: "Padaria Central", descricao: "Porta de vidro temperado", receita: "2300.00", custo: "2450.00", lucro: "-150.00", prejuizo: true },
    ],
    saldoPendente: [
      { orcamentoId: 144, numero: "#0144", cliente: "Ana Paula Lima", descricao: "Janela 4 folhas", valorObra: "3150.00", recebido: "1575.00", saldo: "1575.00", proximoVencimento: "2027-01-05", vencido: false },
      { orcamentoId: 143, numero: "#0143", cliente: "Bruno Reis", descricao: "Box", valorObra: "1000.00", recebido: "0.00", saldo: "1000.00", proximoVencimento: "2026-12-01", vencido: true },
      { orcamentoId: 142, numero: "#0142", cliente: "Carla Dias", descricao: "Espelho", valorObra: "500.00", recebido: "0.00", saldo: "500.00", proximoVencimento: null, vencido: false },
    ],
    ...extra,
  };
}

export const OBRAS: Obra[] = [
  { orcamentoId: 144, numero: "#0144", cliente: "Ana Paula Lima", descricao: "Janela 4 folhas", valorTotal: "3150.00", situacao: "EM_ANDAMENTO" },
  { orcamentoId: 147, numero: "#0147", cliente: "Construtora Alfa", descricao: "Sacada", valorTotal: "12400.00", situacao: "CONCLUIDA" },
];

export function lanc(id: number, extra: Partial<Lancamento> = {}): Lancamento {
  return { id, orcamentoId: 144, tipo: "RECEITA", situacao: "REALIZADO", dataLancamento: "2026-12-10", vencimento: null, valor: "925.00", descricao: null, ...extra };
}

export function detalhe(lancamentos: Lancamento[], extra: Partial<ObraDetalhe> = {}): ObraDetalhe {
  return {
    obra: OBRAS[0],
    totais: { receita: "925.00", custo: "0.00", lucro: "925.00", recebido: "925.00", saldo: "2225.00" },
    lancamentos,
    ...extra,
  };
}
