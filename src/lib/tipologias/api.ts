import { executarRecurso, type Resultado } from "@/lib/recurso";
import { MSG_TIPOLOGIAS, type Tipologia, type TipologiaDados } from "./tipos";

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

/** Cadastra uma tipologia própria. A API grava `propria` sempre verdadeiro e descarta campos de alumínio em vidro. */
export function criarTipologia(d: TipologiaDados): Promise<Resultado<Tipologia>> {
  return executarRecurso<Tipologia>(
    "/api/tipologias",
    "",
    { method: "POST", body: JSON.stringify({ ...d, nome: d.nome.trim() }) },
    { semConexao: MSG_TIPOLOGIAS.semConexaoSalvar, falhaGenerica: MSG_TIPOLOGIAS.erroSalvar },
  );
}

/** Exclusão lógica; só as tipologias próprias podem ser excluídas. */
export function excluirTipologia(id: number): Promise<Resultado<null>> {
  return executarRecurso<null>(
    "/api/tipologias",
    `/${id}`,
    { method: "DELETE" },
    { semConexao: MSG_TIPOLOGIAS.semConexaoSalvar, falhaGenerica: MSG_TIPOLOGIAS.erroExcluir },
  );
}
