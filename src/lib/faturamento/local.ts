import { gravarItem, lerItem } from "@/lib/offline/db";
import type { Faturamento } from "./tipos";

/**
 * Último faturamento visto, guardado no aparelho (armazém `resumoInicio`, chave `faturamento`) para o cartão abrir sem
 * conexão (HU-31). Só totais da empresa: sem descrição de venda, sem nome de cliente. Sai junto com a base local.
 */
const CHAVE = "faturamento";

export type FaturamentoLocal = { faturamento: Faturamento; vistoEm: string };

export function gravarFaturamentoLocal(f: Faturamento, agora: Date = new Date()) {
  gravarItem("resumoInicio", CHAVE, {
    faturamento: {
      ano: f.ano,
      faturamento: f.faturamento,
      limite: f.limite,
      limiteAnual: f.limiteAnual,
      mesesProporcionais: f.mesesProporcionais ?? null,
      percentual: f.percentual,
      restante: f.restante,
      excedente: f.excedente,
      aviso: f.aviso,
      limiteHerdadoDe: f.limiteHerdadoDe ?? null,
      vigenciaInicio: f.vigenciaInicio ?? null,
    },
    vistoEm: agora.toISOString(),
  } satisfies FaturamentoLocal);
}

export function lerFaturamentoLocal(): FaturamentoLocal | null {
  const g = lerItem<FaturamentoLocal>("resumoInicio", CHAVE);
  const f = g?.faturamento;
  if (!f || typeof f.faturamento !== "string" || typeof f.limite !== "string" || typeof f.percentual !== "string") return null;
  if (typeof g.vistoEm !== "string") return null;
  return g;
}
