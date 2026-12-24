import { executarRecurso, type Resultado } from "@/lib/recurso";
import { somenteDigitos } from "./formatar";

export type { Resultado };

export type CategoriaFornecedor = "VIDRO" | "ALUMINIO" | "FERRAGEM" | "ACESSORIO";

export type Fornecedor = {
  id: number;
  nome: string;
  /** Só dígitos. Vem no detalhe; a lista traz só os campos mascarados (HU-32, FR-007). */
  telefone?: string | null;
  /** Só dígitos. Idem. */
  whatsapp?: string | null;
  telefoneMascarado?: string | null;
  whatsappMascarado?: string | null;
  telefoneFormatado?: string | null;
  whatsappFormatado?: string | null;
  categorias: CategoriaFornecedor[];
  descricao: string | null;
  prazoMedioDias: number;
  ativo: boolean;
  emUso: boolean;
  dataHoraCriacao: string;
  /** Na resposta da edição: quantos documentos já emitidos não mudam com a correção (HU-32, FR-019). */
  documentosJaEmitidos?: number;
};

export type FornecedorDados = {
  nome: string;
  telefone: string;
  whatsapp: string;
  categorias: CategoriaFornecedor[];
  descricao: string;
  prazoMedioDias: number;
};

export const CATEGORIAS_FORNECEDOR: { valor: CategoriaFornecedor; rotulo: string }[] = [
  { valor: "VIDRO", rotulo: "Vidro" },
  { valor: "ALUMINIO", rotulo: "Alumínio" },
  { valor: "FERRAGEM", rotulo: "Ferragem" },
  { valor: "ACESSORIO", rotulo: "Acessório" },
];

export const ROTULO_CATEGORIA_FORNECEDOR = Object.fromEntries(
  CATEGORIAS_FORNECEDOR.map((c) => [c.valor, c.rotulo]),
) as Record<CategoriaFornecedor, string>;

export const MSG_FORNECEDORES = {
  semConexao: "Esta ação precisa de conexão.",
  semConexaoLista: "Sem conexão. Conecte-se para ver os fornecedores.",
  erro: "Não foi possível concluir agora. Tente novamente.",
  carregar: "Não foi possível carregar os fornecedores. Tente novamente.",
  nenhum: "Nenhum fornecedor cadastrado.",
  nomeObrigatorio: "Informe o nome do fornecedor.",
  nomeLongo: "O nome deve ter no máximo 120 caracteres.",
  descricaoLonga: "A descrição deve ter no máximo 200 caracteres.",
  contato: "Informe um telefone ou WhatsApp.",
  telefone: "Informe o telefone com DDD.",
  whatsapp: "Informe o WhatsApp com DDD.",
  categoria: "Marque ao menos um item que o fornecedor fornece.",
  prazo: "Informe o prazo em dias, de 0 a 365.",
  nomeRepetido: "Já existe um fornecedor com este nome.",
} as const;

function chamar<T>(caminho: string, init: RequestInit = {}, falha: string = MSG_FORNECEDORES.erro) {
  return executarRecurso<T>("/api/fornecedores", caminho, init, {
    semConexao: MSG_FORNECEDORES.semConexao,
    falhaGenerica: falha,
  });
}

/** Lista ativos e inativos; a tela filtra no aparelho. */
export function listarFornecedores(): Promise<Resultado<Fornecedor[]>> {
  return executarRecurso<Fornecedor[]>(
    "/api/fornecedores",
    "?incluirInativos=true",
    {},
    { semConexao: MSG_FORNECEDORES.semConexaoLista, falhaGenerica: MSG_FORNECEDORES.carregar },
  );
}

/** Detalhe com telefone e WhatsApp completos (a lista traz só mascarados). A resposta não é guardada no aparelho. */
export function buscarFornecedor(id: number) {
  return chamar<Fornecedor>(`/${id}`, {}, MSG_FORNECEDORES.carregar);
}

function corpo(d: FornecedorDados): string {
  return JSON.stringify({
    nome: d.nome.trim(),
    telefone: somenteDigitos(d.telefone),
    whatsapp: somenteDigitos(d.whatsapp),
    categorias: d.categorias,
    descricao: d.descricao.trim(),
    prazoMedioDias: d.prazoMedioDias,
  });
}

export function criarFornecedor(d: FornecedorDados) {
  return chamar<Fornecedor>("", { method: "POST", body: corpo(d) });
}

export function editarFornecedor(id: number, d: FornecedorDados) {
  return chamar<Fornecedor>(`/${id}`, { method: "PUT", body: corpo(d) });
}

export function inativarFornecedor(id: number) {
  return chamar<Fornecedor>(`/${id}/inativar`, { method: "PATCH" });
}

export function reativarFornecedor(id: number) {
  return chamar<Fornecedor>(`/${id}/reativar`, { method: "PATCH" });
}

export function removerFornecedor(id: number) {
  return chamar<null>(`/${id}`, { method: "DELETE" });
}
