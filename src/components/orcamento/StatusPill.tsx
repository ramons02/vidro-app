import type { StatusOrcamento } from "@/lib/orcamentos/tipos";

export const ROTULO_STATUS: Record<StatusOrcamento, string> = {
  RASCUNHO: "Rascunho",
  ENVIADO: "Enviado",
  APROVADO: "Aprovado",
  RECUSADO: "Recusado",
};

const CLASSE: Record<StatusOrcamento, string> = {
  RASCUNHO: "p-blue",
  ENVIADO: "p-warn",
  APROVADO: "p-ok",
  RECUSADO: "p-bad",
};

/** Status por texto e por cor: Rascunho azul, Enviado âmbar, Aprovado verde, Recusado vermelho (FR-013). */
export default function StatusPill({ status }: { status: StatusOrcamento }) {
  return <span className={`pill ${CLASSE[status]}`}>{ROTULO_STATUS[status]}</span>;
}
