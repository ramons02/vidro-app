import { executarRecurso, type Resultado } from "@/lib/recurso";
import { MSG_FAT, type ConfiguracaoMei, type Faturamento, type VendaEntrada, type VendaExterna } from "./tipos";

export type { Resultado };

const ver = { semConexao: MSG_FAT.semConexaoVer, falhaGenerica: MSG_FAT.falha };
const salvar = { semConexao: MSG_FAT.semConexao, falhaGenerica: MSG_FAT.falhaSalvar };

/** Sem `ano`, a API usa o ano corrente no fuso America/Sao_Paulo. */
export function obterFaturamento(ano?: number): Promise<Resultado<Faturamento>> {
  return executarRecurso<Faturamento>("/api/faturamento", ano === undefined ? "" : `?ano=${ano}`, {}, ver);
}

/** `vigenciaInicio` AAAA-MM-DD dentro do ano, ou nulo para valer desde 1 de janeiro. */
export function salvarLimite(ano: number, valor: string, vigenciaInicio: string | null): Promise<Resultado<null>> {
  return executarRecurso<null>("/api/faturamento", `/limites/${ano}`, { method: "PUT", body: JSON.stringify({ valor, vigenciaInicio }) }, salvar);
}

export function obterConfiguracao(): Promise<Resultado<ConfiguracaoMei>> {
  return executarRecurso<ConfiguracaoMei>("/api/faturamento", "/configuracao", {}, ver);
}

/** Data de abertura do MEI (AAAA-MM-DD) ou nulo para limpar; no ano da abertura o limite é proporcional. */
export function salvarConfiguracao(dataAbertura: string | null): Promise<Resultado<null>> {
  return executarRecurso<null>("/api/faturamento", "/configuracao", { method: "PUT", body: JSON.stringify({ dataAbertura }) }, salvar);
}

export function listarVendas(ano: number): Promise<Resultado<VendaExterna[]>> {
  return executarRecurso<VendaExterna[]>("/api/faturamento", `/vendas-externas?ano=${ano}`, {}, ver);
}

export function criarVenda(e: VendaEntrada): Promise<Resultado<VendaExterna>> {
  return executarRecurso<VendaExterna>("/api/faturamento", "/vendas-externas", { method: "POST", body: JSON.stringify(e) }, salvar);
}

export function atualizarVenda(id: number, e: VendaEntrada): Promise<Resultado<VendaExterna>> {
  return executarRecurso<VendaExterna>("/api/faturamento", `/vendas-externas/${id}`, { method: "PUT", body: JSON.stringify(e) }, salvar);
}

export function excluirVenda(id: number): Promise<Resultado<null>> {
  return executarRecurso<null>("/api/faturamento", `/vendas-externas/${id}`, { method: "DELETE" }, salvar);
}
