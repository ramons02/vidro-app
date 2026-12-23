import { executarRecurso, type Resultado } from "@/lib/recurso";

export type { Resultado };

export type Categoria = "VIDRO" | "FERRAGEM" | "PERFIL" | "ACESSORIO";
export type Unidade = "M2" | "UN" | "KIT" | "BARRA";

export type Material = {
  id: number;
  nome: string;
  categoria: Categoria;
  unidade: Unidade;
  /** Texto decimal com ponto, por exemplo "380.00". */
  preco: string;
  precoAtualizadoEm: string | null;
  ativo: boolean;
  emUso: boolean;
  /** Só para vidro (HU-16): espessura em mm (2 a 30) e indicador de temperado. */
  espessuraMm?: number | null;
  temperado?: boolean;
  /** Fornecedor vinculado (HU-21); nulo quando não há vínculo. */
  fornecedorId?: number | null;
  fornecedorNome?: string | null;
  fornecedorAtivo?: boolean | null;
};

export type MaterialDados = {
  nome: string;
  categoria: Categoria;
  unidade: Unidade;
  /** Texto decimal com ponto, já validado pelo aparelho. */
  preco: string;
  /** Só para vidro: nulo apaga a espessura. */
  espessuraMm?: number | null;
  temperado?: boolean;
  /** Opcional: nulo desfaz o vínculo; ausente não envia o campo. */
  fornecedorId?: number | null;
};

export const CATEGORIAS: { valor: Categoria; rotulo: string }[] = [
  { valor: "VIDRO", rotulo: "Vidro" },
  { valor: "FERRAGEM", rotulo: "Ferragem" },
  { valor: "PERFIL", rotulo: "Perfil" },
  { valor: "ACESSORIO", rotulo: "Acessório" },
];

export const ROTULO_UNIDADE: Record<Unidade, string> = { M2: "m²", UN: "un", KIT: "kit", BARRA: "barra" };

/** Vidro usa só m²; as demais categorias usam un, kit ou barra. */
export function unidadesDa(categoria: Categoria): Unidade[] {
  return categoria === "VIDRO" ? ["M2"] : ["UN", "KIT", "BARRA"];
}

export const MSG_MATERIAIS = {
  semConexao: "Sem conexão. Conecte-se para alterar materiais.",
  semConexaoLista: "Sem conexão. Conecte-se para ver os materiais.",
  erro: "Não foi possível concluir agora. Tente novamente.",
  carregar: "Não foi possível carregar os materiais. Tente novamente.",
  nenhum: "Nenhum material encontrado.",
  nomeObrigatorio: "Informe o nome do material.",
  nomeLongo: "O nome deve ter no máximo 120 caracteres.",
  categoria: "Escolha a categoria.",
  unidade: "Escolha a unidade.",
  unidadeIncompativel: "Vidro usa unidade m²; as demais categorias usam un, kit ou barra.",
  emUsoEdicao: "Material em uso: só o nome e o preço podem ser alterados.",
  espessura: "A espessura deve ser de 2 a 30 mm.",
  emUsoRemocao: "Este material está em uso e não pode ser removido. Você pode inativá-lo.",
} as const;

function chamar<T>(caminho: string, init: RequestInit = {}, falha: string = MSG_MATERIAIS.erro) {
  return executarRecurso<T>("/api/materiais", caminho, init, {
    semConexao: MSG_MATERIAIS.semConexao,
    falhaGenerica: falha,
  });
}

/** Lista todos os materiais, ativos e inativos; a tela filtra e busca no aparelho. */
export function listarMateriais(): Promise<Resultado<Material[]>> {
  return executarRecurso<Material[]>(
    "/api/materiais",
    "?incluirInativos=true",
    {},
    { semConexao: MSG_MATERIAIS.semConexaoLista, falhaGenerica: MSG_MATERIAIS.carregar },
  );
}

export function criarMaterial(d: MaterialDados) {
  return chamar<Material>("", { method: "POST", body: JSON.stringify({ ...d, nome: d.nome.trim() }) });
}

export function editarMaterial(id: number, d: MaterialDados) {
  return chamar<Material>(`/${id}`, { method: "PUT", body: JSON.stringify({ ...d, nome: d.nome.trim() }) });
}

export function inativarMaterial(id: number) {
  return chamar<Material>(`/${id}/inativar`, { method: "POST" });
}

export function reativarMaterial(id: number) {
  return chamar<Material>(`/${id}/reativar`, { method: "POST" });
}

export function removerMaterial(id: number) {
  return chamar<null>(`/${id}`, { method: "DELETE" });
}
