import { executarRecurso, type Resultado } from "@/lib/recurso";
import { MSG_AGENDA, type Agendamento, type AgendamentoEntrada } from "./tipos";

export type { Resultado };

const textos = { semConexao: MSG_AGENDA.semConexao, falhaGenerica: MSG_AGENDA.falha };
const textosVer = { semConexao: MSG_AGENDA.semConexao, falhaGenerica: MSG_AGENDA.carregar };

/** Compromissos de hoje em diante, em ordem de data, hora e criação; `incluirCancelados` traz os cancelados. */
export function listarAgenda(incluirCancelados: boolean): Promise<Resultado<Agendamento[]>> {
  const q = incluirCancelados ? "?incluirCancelados=true" : "";
  return executarRecurso<Agendamento[]>("/api/agendamentos", q, {}, textosVer);
}

/** Próximos compromissos a partir de agora, para a tela Início (limite padrão 3, máximo 20). */
export function listarProximos(limite = 3): Promise<Resultado<Agendamento[]>> {
  return executarRecurso<Agendamento[]>("/api/agendamentos", `/proximos?limite=${limite}`, {}, textosVer);
}

/** Compromissos de um orçamento, sem filtro de data. */
export function listarDoOrcamento(orcamentoId: number): Promise<Resultado<Agendamento[]>> {
  return executarRecurso<Agendamento[]>("/api/agendamentos", `?orcamentoId=${orcamentoId}`, {}, textosVer);
}

export function criarAgendamento(e: AgendamentoEntrada): Promise<Resultado<Agendamento>> {
  return executarRecurso<Agendamento>("/api/agendamentos", "", { method: "POST", body: JSON.stringify(e) }, textos);
}

export function atualizarAgendamento(id: number, e: AgendamentoEntrada): Promise<Resultado<Agendamento>> {
  return executarRecurso<Agendamento>("/api/agendamentos", `/${id}`, { method: "PUT", body: JSON.stringify(e) }, textos);
}

export function cancelarAgendamento(id: number): Promise<Resultado<Agendamento>> {
  return executarRecurso<Agendamento>("/api/agendamentos", `/${id}/cancelar`, { method: "POST" }, textos);
}
