import { executarRecurso, type Resultado } from "@/lib/recurso";

export type { Resultado };

/** Quantidades trafegam e ficam em texto decimal com ponto (nunca Number). */
export type ItemEstoque = {
  id: number;
  materialId: number;
  nome: string;
  /** Rótulo pronto: "m²", "un", "kit" ou "barra". */
  unidade: string;
  fornecedorNome: string | null;
  quantidade: string;
  quantidadeMinima: string;
  baixo: boolean;
  ativo: boolean;
};

export type TipoMovimento = "ENTRADA" | "SAIDA";

export type Movimento = {
  id: number;
  tipo: TipoMovimento;
  quantidade: string;
  saldoApos: string;
  /** AAAA-MM-DD. */
  dataMovimento: string;
  observacao: string | null;
  criadoEm: string;
};

export type MovimentoDados = {
  tipo: TipoMovimento;
  /** Texto decimal com ponto, já validado. */
  quantidade: string;
  dataMovimento: string;
  observacao: string;
};

export const MSG_ESTOQUE = {
  semConexao: "Sem conexão. O estoque exige conexão.",
  erro: "Não foi possível concluir agora. Tente novamente.",
  carregar: "Não foi possível carregar o estoque. Tente novamente.",
  carregarHistorico: "Não foi possível carregar o histórico. Tente novamente.",
  nenhum: "Nenhum item no estoque.",
  nenhumMovimento: "Nenhum movimento registrado.",
  escolhaMaterial: "Escolha o material.",
  dataFutura: "A data não pode ser futura.",
  observacaoLonga: "A observação deve ter no máximo 200 caracteres.",
} as const;

type ItemBruto = Omit<ItemEstoque, "quantidade" | "quantidadeMinima"> & {
  quantidade: unknown;
  quantidadeMinima: unknown;
};
type MovimentoBruto = Omit<Movimento, "quantidade" | "saldoApos"> & { quantidade: unknown; saldoApos: unknown };

/**
 * A API envia o decimal como número JSON. Com até 3 casas, o texto do número lido é exato,
 * e daqui em diante a quantidade só circula como texto.
 */
export function textoDecimal(v: unknown): string {
  if (typeof v === "string") return v;
  if (typeof v === "number") return String(v);
  return "0";
}

function item(b: ItemBruto): ItemEstoque {
  return { ...b, fornecedorNome: b.fornecedorNome ?? null, quantidade: textoDecimal(b.quantidade), quantidadeMinima: textoDecimal(b.quantidadeMinima) };
}

function movimento(b: MovimentoBruto): Movimento {
  return { ...b, observacao: b.observacao ?? null, quantidade: textoDecimal(b.quantidade), saldoApos: textoDecimal(b.saldoApos) };
}

function mapear<T, U>(r: Resultado<T>, f: (d: T) => U): Resultado<U> {
  return r.ok ? { ok: true, dados: f(r.dados), mensagem: r.mensagem } : r;
}

function chamar<T>(caminho: string, init: RequestInit = {}, falha: string = MSG_ESTOQUE.erro) {
  return executarRecurso<T>("/api/estoque", caminho, init, { semConexao: MSG_ESTOQUE.semConexao, falhaGenerica: falha });
}

/** Número JSON literal a partir do texto decimal já validado, sem converter para Number. */
function literal(valor: string): string {
  if (!/^\d+(\.\d+)?$/.test(valor)) throw new Error("quantidade inválida");
  return valor;
}

/** Lista ativos e inativos; a tela filtra no aparelho. */
export async function listarEstoque(): Promise<Resultado<ItemEstoque[]>> {
  const r = await chamar<ItemBruto[]>("?inativos=true", {}, MSG_ESTOQUE.carregar);
  return mapear(r, (d) => (d ?? []).map(item));
}

export async function adicionarItem(materialId: number, quantidadeMinima: string) {
  const r = await chamar<ItemBruto>("", {
    method: "POST",
    body: `{"materialId":${Math.trunc(materialId)},"quantidadeMinima":${literal(quantidadeMinima)}}`,
  });
  return mapear(r, item);
}

export async function alterarMinimo(id: number, quantidadeMinima: string) {
  const r = await chamar<ItemBruto>(`/${id}`, { method: "PUT", body: `{"quantidadeMinima":${literal(quantidadeMinima)}}` });
  return mapear(r, item);
}

export async function registrarMovimento(id: number, d: MovimentoDados) {
  const corpo = `{"tipo":${JSON.stringify(d.tipo)},"quantidade":${literal(d.quantidade)},"dataMovimento":${JSON.stringify(d.dataMovimento)},"observacao":${JSON.stringify(d.observacao.trim())}}`;
  const r = await chamar<ItemBruto>(`/${id}/movimentos`, { method: "POST", body: corpo });
  return mapear(r, item);
}

export async function historicoMovimentos(id: number, pagina: number, tamanho: number) {
  const r = await chamar<MovimentoBruto[]>(`/${id}/movimentos?pagina=${pagina}&tamanho=${tamanho}`, {}, MSG_ESTOQUE.carregarHistorico);
  return mapear(r, (d) => (d ?? []).map(movimento));
}

/** A API alterna o estado (rota herdada): a tela só chama conhecendo o estado atual. */
export function inativarItem(id: number) {
  return chamar<null>(`/${id}/toggle-status`, { method: "PATCH" });
}

export function reativarItem(id: number) {
  return chamar<null>(`/${id}/toggle-status`, { method: "PATCH" });
}
