import type { OrcamentoLocal } from "@/lib/orcamentos/tipos";
import { gravarItem, lerItem, listarItens, novoUuid, removerItem } from "./db";

/**
 * Avisos de sincronização guardados no armazém `descartadas` (FR-013 a FR-015, FR-019): cada um fica no aparelho até a
 * pessoa dispensar. Quando houve perda de edição, `copia` guarda a versão descartada para "Ver minha versão".
 */
export type AvisoLocal = {
  chave: string;
  /** Rascunho a que o aviso se refere. */
  idLocal: string | null;
  orcamentoId: number | null;
  motivo: string;
  data: string;
  situacao: "ABERTO";
  /** Versão do aparelho que perdeu no conflito; nula nos avisos sem descarte. */
  copia: OrcamentoLocal | null;
};

export const MSG_RECALCULADO = "O valor foi recalculado com os preços atuais.";
export const MSG_NAO_RASCUNHO = "Este orçamento já foi enviado e não pode mais ser editado.";

export function listarAvisos(): AvisoLocal[] {
  return listarItens<AvisoLocal>("descartadas")
    .filter((a) => a.situacao === "ABERTO")
    .sort((a, b) => a.data.localeCompare(b.data));
}

export function registrarAviso(a: Omit<AvisoLocal, "chave" | "data" | "situacao"> & { chave?: string }): AvisoLocal {
  const aviso: AvisoLocal = { chave: a.chave ?? novoUuid(), idLocal: a.idLocal, orcamentoId: a.orcamentoId, motivo: a.motivo, copia: a.copia, data: new Date().toISOString(), situacao: "ABERTO" };
  // O mesmo aviso (mesma chave) não se repete: reenvios idempotentes não geram avisos duplicados.
  if (!lerItem("descartadas", aviso.chave)) gravarItem("descartadas", aviso.chave, aviso);
  return aviso;
}

/** "Dispensar": a pessoa viu e decidiu; só então a versão descartada é apagada (FR-014). */
export function dispensarAviso(chave: string) {
  removerItem("descartadas", chave);
}
