import { executarRecurso, type Resultado } from "@/lib/recurso";
import { MSG_LINHAS, type LinhaAluminio, type LinhaDados } from "./tipos";

export type { Resultado };

function chamar<T>(caminho: string, init: RequestInit = {}, falha: string = MSG_LINHAS.erro) {
  return executarRecurso<T>("/api/linhas-aluminio", caminho, init, {
    semConexao: MSG_LINHAS.semConexao,
    falhaGenerica: falha,
  });
}

/** Lista todas as linhas, ativas e inativas; a tela esconde as inativas por padrão. */
export function listarLinhas(): Promise<Resultado<LinhaAluminio[]>> {
  return executarRecurso<LinhaAluminio[]>(
    "/api/linhas-aluminio",
    "",
    {},
    { semConexao: MSG_LINHAS.semConexaoLista, falhaGenerica: MSG_LINHAS.carregar },
  );
}

export function criarLinha(d: LinhaDados) {
  return chamar<LinhaAluminio>("", { method: "POST", body: JSON.stringify({ ...d, nome: d.nome.trim() }) });
}

export function editarLinha(id: number, d: LinhaDados) {
  return chamar<LinhaAluminio>(`/${id}`, { method: "PUT", body: JSON.stringify({ ...d, nome: d.nome.trim() }) });
}

/** Alterna ativa e inativa: é o que o app usa para Inativar e Reativar (não há exclusão). */
export function alternarLinha(id: number) {
  return chamar<LinhaAluminio>(`/${id}/toggle-status`, { method: "PATCH" });
}
