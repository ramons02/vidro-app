/** Forma de pagamento do orçamento (HU-30, FR-008). O valor é o da API. */
export const FORMAS_PAGAMENTO = ["PIX", "DINHEIRO", "CARTAO_DEBITO", "CARTAO_CREDITO", "BOLETO", "TRANSFERENCIA"] as const;

export type FormaPagamento = (typeof FORMAS_PAGAMENTO)[number];

export const ROTULO_PAGAMENTO: Record<FormaPagamento, string> = {
  PIX: "Pix",
  DINHEIRO: "Dinheiro",
  CARTAO_DEBITO: "Cartão de débito",
  CARTAO_CREDITO: "Cartão de crédito",
  BOLETO: "Boleto",
  TRANSFERENCIA: "Transferência",
};

export function formaValida(v: unknown): v is FormaPagamento {
  return typeof v === "string" && (FORMAS_PAGAMENTO as readonly string[]).includes(v);
}

/** Texto da forma de pagamento para a tela, ou vazio. */
export function rotuloPagamento(v: string | null | undefined): string {
  return formaValida(v) ? ROTULO_PAGAMENTO[v] : "";
}
