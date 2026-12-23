import { criarOrcamento, salvarOrcamento, type Resultado } from "./api";
import { MSG_ORC } from "./entrada";
import { descartarOperacoesDe } from "@/lib/offline/rascunhos";
import { clienteEhPendente, pedidoDe } from "./pedido";
import { gravarRascunho, lerRascunho } from "./local";
import type { OrcamentoDTO, OrcamentoLocal } from "./tipos";

export { pedidoDe };

export type ResultadoSincronia =
  | { estado: "sincronizado"; conflito?: boolean }
  /** Sem conexão ou falha do servidor: o rascunho segue guardado e será reenviado. */
  | { estado: "pendente" }
  /** Falta dado obrigatório: nada foi enviado. */
  | { estado: "incompleto" }
  | { estado: "falha"; mensagem: string }
  | { estado: "somenteLeitura"; mensagem: string }
  | { estado: "sessao" }
  | { estado: "inexistente" };

/** Aplica a resposta do servidor ao rascunho, sem perder o que foi digitado durante o envio. */
function aplicarResposta(enviado: OrcamentoLocal, dtoSrv: OrcamentoDTO): OrcamentoLocal {
  const atual = lerRascunho(enviado.idLocal) ?? enviado;
  const idsEnviados = new Map<string, number>();
  enviado.itens.forEach((it, n) => {
    const srv = dtoSrv.itens[n];
    if (srv) idsEnviados.set(it.idLocal, srv.id);
  });
  const inalterado = atual.ultimaAlteracao === enviado.ultimaAlteracao;
  return {
    ...atual,
    idServidor: dtoSrv.id,
    versao: dtoSrv.versao,
    numeroFormatado: dtoSrv.numeroFormatado,
    status: dtoSrv.status,
    itens: atual.itens.map((it) => {
      const id = idsEnviados.get(it.idLocal);
      return id === undefined ? it : { ...it, idServidor: id };
    }),
    sincronizado: inalterado,
    servidor: dtoSrv,
  };
}

/** Rascunho que está sendo enviado agora pelo salvamento online: a fila espera ele terminar. */
export function emEnvioDireto(idLocal: string): boolean {
  return emVoo.has(idLocal);
}

const emVoo = new Map<string, { promessa: Promise<ResultadoSincronia>; alteracao: string }>();

/**
 * Envia o rascunho ao servidor: POST com o identificador local enquanto não há número, PUT com a versão depois.
 * Repetir o envio nunca duplica o orçamento (FR-006). Chamadas simultâneas sobre o mesmo rascunho se juntam.
 * A fila de sincronização completa e o reenvio automático global são da HU-22.
 */
export async function sincronizar(idLocal: string): Promise<ResultadoSincronia> {
  const atual = lerRascunho(idLocal);
  if (!atual) return { estado: "inexistente" };
  const andamento = emVoo.get(idLocal);
  if (andamento) {
    if (andamento.alteracao === atual.ultimaAlteracao) return andamento.promessa;
    await andamento.promessa;
    return sincronizar(idLocal);
  }
  const promessa = enviar(atual).finally(() => emVoo.delete(idLocal));
  emVoo.set(idLocal, { promessa, alteracao: atual.ultimaAlteracao });
  return promessa;
}

async function enviar(o: OrcamentoLocal): Promise<ResultadoSincronia> {
  if (o.status !== "RASCUNHO") return { estado: "sincronizado" };
  if (o.sincronizado && o.idServidor !== undefined) return { estado: "sincronizado" };
  const pedido = pedidoDe(o);
  if (!pedido) return { estado: "incompleto" };
  // Cliente cadastrado sem conexão: o rascunho só vai pela fila, depois do cliente (HU-22, FR-026).
  if (clienteEhPendente(o)) return { estado: "pendente" };

  let conflito = false;
  let r: Resultado<OrcamentoDTO>;
  let versao = o.versao;
  for (let tentativa = 0; ; tentativa++) {
    r =
      o.idServidor === undefined
        ? await criarOrcamento(pedido)
        : await salvarOrcamento(o.idServidor, { ...pedido, versao });
    if (!(!r.ok && r.tipo === "conflito" && tentativa === 0)) break;
    const srv = r.dados as OrcamentoDTO | undefined;
    if (!srv || srv.status !== "RASCUNHO") break;
    // Vale a última alteração: reenvia o que está no aparelho sobre a versão atual do servidor.
    conflito = true;
    versao = srv.versao;
  }

  if (r.ok) {
    if (!r.dados) return { estado: "pendente" };
    const aplicado = aplicarResposta(o, r.dados);
    gravarRascunho(aplicado);
    if (aplicado.sincronizado) descartarOperacoesDe(o.idLocal);
    return { estado: "sincronizado", ...(conflito ? { conflito: true } : {}) };
  }
  if (r.tipo === "sessao") return { estado: "sessao" };
  if (r.tipo === "rede" || r.tipo === "erro") return { estado: "pendente" };
  if (r.tipo === "conflito") {
    const srv = r.dados as OrcamentoDTO | undefined;
    const atual = lerRascunho(o.idLocal) ?? o;
    gravarRascunho({ ...atual, status: srv?.status ?? "ENVIADO", ...(srv ? { servidor: srv, versao: srv.versao } : {}) });
    return { estado: "somenteLeitura", mensagem: r.mensagem || MSG_ORC.somenteLeitura };
  }
  return { estado: "falha", mensagem: r.mensagem };
}
