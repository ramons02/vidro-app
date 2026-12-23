import { gravarItem, lerItem } from "@/lib/offline/db";
import type { ResumoInicio } from "./tipos";

/**
 * Último resumo do Início guardado no aparelho (armazém `resumoInicio`, HU-22) para a tela abrir sem conexão.
 * Guarda só os campos exibidos, sem telefone, endereço, e-mail nem token; é apagado ao sair com a base local (FR-014).
 */
const CHAVE = "ultimo";

export type ResumoLocal = { resumo: ResumoInicio };

function texto(v: unknown): string {
  return typeof v === "string" ? v : "";
}

function copiaExibida(r: ResumoInicio): ResumoInicio {
  return {
    usuarioNome: r.usuarioNome,
    mesReferencia: r.mesReferencia,
    indicadores: {
      aprovadoNoMes: r.indicadores.aprovadoNoMes,
      orcamentosAbertos: r.indicadores.orcamentosAbertos,
      aReceber: r.indicadores.aReceber,
      obrasEmAndamento: r.indicadores.obrasEmAndamento,
    },
    ultimosOrcamentos: r.ultimosOrcamentos.map((o) => ({
      id: o.id,
      numeroFormatado: o.numeroFormatado,
      clienteNome: o.clienteNome,
      descricao: o.descricao,
      status: o.status,
      valorTotal: o.valorTotal,
    })),
    proximosCompromissos: r.proximosCompromissos.map((c) => ({
      id: c.id,
      tipo: c.tipo,
      clienteNome: c.clienteNome,
      dataHora: c.dataHora,
    })),
    geradoEm: r.geradoEm,
  };
}

export function gravarResumoLocal(r: ResumoInicio) {
  gravarItem("resumoInicio", CHAVE, { resumo: copiaExibida(r) } satisfies ResumoLocal);
}

export function lerResumoLocal(): ResumoLocal | null {
  const g = lerItem<ResumoLocal>("resumoInicio", CHAVE);
  const r = g?.resumo;
  if (!r || !r.indicadores || !Array.isArray(r.ultimosOrcamentos) || !Array.isArray(r.proximosCompromissos)) return null;
  if (!texto(r.indicadores.aprovadoNoMes) || !texto(r.geradoEm)) return null;
  return g;
}
