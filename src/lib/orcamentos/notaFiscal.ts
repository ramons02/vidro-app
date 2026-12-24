import type { ClienteLocal } from "@/lib/offline/clientes";

/** Textos da solicitação de nota fiscal (HU-29). */
export const MSG_NF = {
  rotulo: "Solicitar nota fiscal",
  alertaPj: "Para clientes PJ (CNPJ), a emissão de nota fiscal é obrigatória para MEI.",
  avisoContadora: "Confirme com a contadora se esta venda pode ficar sem nota individual.",
  semConexao: "Alterar a solicitação de nota exige conexão.",
  salva: "Solicitação de nota salva.",
  erro: "Não foi possível salvar a solicitação de nota. Tente novamente.",
} as const;

export type TipoDocumento = "CPF" | "CNPJ" | null | undefined;

/** Tipo do documento do cliente escolhido na lista do aparelho; o número nunca fica guardado aqui. */
export function tipoDocumentoDe(clienteId: number | null, clientes: Pick<ClienteLocal, "id" | "tipoDocumento">[]): TipoDocumento {
  if (clienteId === null) return null;
  return clientes.find((c) => c.id === clienteId)?.tipoDocumento ?? null;
}

/** Cliente com CNPJ: o campo fica marcado e não pode ser desmarcado (FR-002). */
export function notaTravada(tipo: TipoDocumento): boolean {
  return tipo === "CNPJ";
}

/** Valor mostrado: CNPJ sempre marcado, mesmo que o rascunho diga o contrário. */
export function solicitarEfetivo(solicitar: boolean | undefined, tipo: TipoDocumento): boolean {
  return notaTravada(tipo) || solicitar === true;
}

/** Escolher ou trocar o cliente marca o campo; sem cliente, fica desmarcado (CA-1 a CA-3). */
export function solicitarAoEscolherCliente(clienteId: number | null): boolean {
  return clienteId !== null;
}

/** Aviso abaixo do campo: alerta de PJ, ou o da contadora quando o administrador desmarca. */
export function avisoDaNota(solicitar: boolean, tipo: TipoDocumento): string {
  if (notaTravada(tipo)) return MSG_NF.alertaPj;
  return !solicitar && tipo !== null ? MSG_NF.avisoContadora : "";
}
