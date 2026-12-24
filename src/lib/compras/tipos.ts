/** Quantidades e valores circulam como texto decimal com ponto (nunca Number). */
export type LinhaCompra = {
  materialId: number;
  nome: string;
  /** Rótulo pronto: "barra", "m²", "un" ou "kit". */
  unidade: string;
  necessario: string;
  emEstoque: string;
  aComprar: string;
  precoUnitario: string;
  subtotal: string;
  cadastrado: boolean;
};

export type GrupoCompra = {
  fornecedorId: number | null;
  fornecedorNome: string;
  itens: LinhaCompra[];
  total: string;
};

export type ListaCompras = {
  orcamentoId: number;
  numero: string;
  abaterEstoque: boolean;
  grupos: GrupoCompra[];
  totalGeral: string;
  avisos: string[];
};

export type OrcamentoAprovado = { id: number; numeroFormatado: string };

export const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export const MSG_COMPRAS = {
  semConexao: "Sem conexão. A lista de compras exige conexão.",
  carregar: "Não foi possível carregar a lista de compras. Tente novamente.",
  carregarOrcamentos: "Não foi possível carregar os orçamentos. Tente novamente.",
  arquivo: "Não foi possível gerar o arquivo. Tente novamente.",
  nenhumAprovado: "Nenhum orçamento aprovado ainda.",
  naoCadastrado: "Material não cadastrado",
  avisoReserva: "Estoque não é reservado entre orçamentos.",
} as const;
