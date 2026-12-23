import { executarRecurso, type Resultado } from "@/lib/recurso";
import { MSG_INICIO, type ResumoInicio } from "./tipos";

const textos = { semConexao: MSG_INICIO.semConexao, falhaGenerica: MSG_INICIO.falha };

/** Resumo da tela Início (HU-23): quatro indicadores, últimos orçamentos e próximos compromissos. */
export function obterResumo(): Promise<Resultado<ResumoInicio>> {
  return executarRecurso<ResumoInicio>("/api/inicio", "", {}, textos);
}
