import { lerMedidaCalc, lerQuantidadeCalc } from "@/lib/calculadora/entrada";
import { criarOrcamento, salvarOrcamento, type PedidoOrcamento, type Resultado } from "./api";
import { lerPercentual, lerValidade, MSG_ORC } from "./entrada";
import { gravarRascunho, lerRascunho } from "./local";
import type { OrcamentoDTO, OrcamentoLocal } from "./tipos";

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

/**
 * Pedido da API a partir do rascunho, ou nulo se faltar dado obrigatório. Sem valores calculados:
 * o servidor recalcula tudo e prevalece (FR-016).
 */
export function pedidoDe(o: OrcamentoLocal): PedidoOrcamento | null {
  if (o.clienteId === null || o.descricao.trim() === "") return null;
  const p = lerPercentual(o.percentualInstalacao);
  const v = lerValidade(o.validadeDias);
  if (!p.ok || !v.ok || o.itens.length === 0) return null;
  const itens: PedidoOrcamento["itens"] = [];
  for (const i of o.itens) {
    const l = lerMedidaCalc(i.larguraCm, "largura");
    const a = lerMedidaCalc(i.alturaCm, "altura");
    const q = lerQuantidadeCalc(i.quantidade);
    if (!l.ok || !a.ok || !q.ok || i.materialId === null) return null;
    const e = i.esquadria;
    if (i.tipo === "ESQUADRIA" && (!e || e.tipologiaId === null || e.linhaId === null || e.corId === null)) return null;
    itens.push({
      ...(i.idServidor !== undefined ? { id: i.idServidor } : {}),
      idLocal: i.idLocal,
      tipo: i.tipo,
      ...(i.tipo === "ESQUADRIA" && e ? { esquadria: { tipologiaId: e.tipologiaId as number, linhaId: e.linhaId as number, corId: e.corId as number } } : {}),
      materialId: i.materialId,
      larguraCm: l.valor,
      alturaCm: a.valor,
      quantidade: Number(q.valor),
    });
  }
  return {
    idLocal: o.idLocal,
    clienteId: o.clienteId,
    descricao: o.descricao.trim().replace(/\s+/g, " "),
    percentualInstalacao: p.valor,
    validadeDias: v.valor,
    itens,
  };
}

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
    gravarRascunho(aplicarResposta(o, r.dados));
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
