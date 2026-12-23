import { executarRecurso, type Resultado } from "@/lib/recurso";
import {
  MSG_FIN,
  type Lancamento,
  type LancamentoEntrada,
  type Obra,
  type ObraDetalhe,
  type ParcelasEntrada,
  type Resumo,
} from "./tipos";

export type { Resultado };

const verTextos = { semConexao: MSG_FIN.semConexaoVer, falhaGenerica: MSG_FIN.carregar };
const salvarTextos = { semConexao: MSG_FIN.semConexaoSalvar, falhaGenerica: MSG_FIN.falha };

/** Resumo do período, datas AAAA-MM-DD. A API calcula tudo; o app só exibe. */
export function buscarResumo(de: string, ate: string): Promise<Resultado<Resumo>> {
  const q = `?de=${encodeURIComponent(de)}&ate=${encodeURIComponent(ate)}`;
  return executarRecurso<Resumo>("/api/financeiro", `/resumo${q}`, {}, verTextos);
}

export function listarObras(): Promise<Resultado<Obra[]>> {
  return executarRecurso<Obra[]>("/api/financeiro", "/obras", {}, verTextos);
}

export function buscarObra(orcamentoId: number): Promise<Resultado<ObraDetalhe>> {
  return executarRecurso<ObraDetalhe>("/api/financeiro", `/obras/${orcamentoId}`, {}, verTextos);
}

export function criarLancamento(e: LancamentoEntrada): Promise<Resultado<Lancamento>> {
  return executarRecurso<Lancamento>("/api/lancamentos", "", { method: "POST", body: JSON.stringify(e) }, salvarTextos);
}

export function atualizarLancamento(id: number, e: LancamentoEntrada): Promise<Resultado<Lancamento>> {
  return executarRecurso<Lancamento>("/api/lancamentos", `/${id}`, { method: "PUT", body: JSON.stringify(e) }, salvarTextos);
}

export function excluirLancamento(id: number): Promise<Resultado<null>> {
  return executarRecurso<null>(
    "/api/lancamentos",
    `/${id}`,
    { method: "DELETE" },
    { semConexao: MSG_FIN.semConexaoExcluir, falhaGenerica: MSG_FIN.falha },
  );
}

export function gerarParcelas(e: ParcelasEntrada): Promise<Resultado<Lancamento[]>> {
  return executarRecurso<Lancamento[]>(
    "/api/lancamentos",
    "/parcelas-padrao",
    { method: "POST", body: JSON.stringify(e) },
    { semConexao: MSG_FIN.semConexaoParcelas, falhaGenerica: MSG_FIN.falha },
  );
}
