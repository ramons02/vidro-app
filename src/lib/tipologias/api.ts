import { executarRecurso, type Resultado } from "@/lib/recurso";
import { MSG_TIPOLOGIAS, type Tipologia } from "./tipos";

export type { Resultado };

/** Lista as tipologias ativas: próprias primeiro e depois a biblioteca. O filtro por categoria é feito no aparelho. */
export function listarTipologias(): Promise<Resultado<Tipologia[]>> {
  return executarRecurso<Tipologia[]>(
    "/api/tipologias",
    "",
    {},
    { semConexao: MSG_TIPOLOGIAS.semConexao, falhaGenerica: MSG_TIPOLOGIAS.falha },
  );
}
