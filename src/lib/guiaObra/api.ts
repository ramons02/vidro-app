import { executarRecurso, type Resultado } from "@/lib/recurso";
import { MSG_GUIA, type Entrega, type EtapaAtualizada, type GuiaObra } from "./tipos";

export type { Resultado };

const base = (id: number) => `/api/guia-obra/${id}`;

/** Guia do orçamento Aprovado; a API cria as etapas na primeira chamada. */
export function buscarGuia(id: number): Promise<Resultado<GuiaObra>> {
  return executarRecurso<GuiaObra>(base(id), "", {}, { semConexao: MSG_GUIA.semConexaoVer, falhaGenerica: MSG_GUIA.carregar });
}

export function marcarEtapa(id: number, etapaId: number, concluida: boolean): Promise<Resultado<EtapaAtualizada>> {
  return executarRecurso<EtapaAtualizada>(
    base(id),
    `/etapas/${etapaId}`,
    { method: "PUT", body: JSON.stringify({ concluida }) },
    { semConexao: MSG_GUIA.semConexaoMarcar, falhaGenerica: MSG_GUIA.falha },
  );
}

/** Registra a entrega com a assinatura em PNG base64 puro. A imagem só vai no corpo, nunca no endereço. */
export function registrarEntrega(id: number, assinaturaPng: string): Promise<Resultado<Entrega>> {
  return executarRecurso<Entrega>(
    base(id),
    "/entrega",
    { method: "POST", body: JSON.stringify({ assinaturaPng }) },
    { semConexao: MSG_GUIA.semConexaoAssinar, falhaGenerica: MSG_GUIA.falha },
  );
}
