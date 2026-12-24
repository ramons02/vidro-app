import { executarRecurso, type Resultado } from "@/lib/recurso";
import { documentoParaEnvio } from "./documento";

export type { Resultado };

export type Cliente = {
  id: number;
  nome: string;
  /**
   * Telefone completo: vem só no detalhe (`GET /api/clientes/{id}`) e no cliente cadastrado neste aparelho, ainda não enviado.
   * A lista e a busca trazem apenas `telefoneMascarado` (HU-32, FR-007).
   */
  telefone?: string | null;
  email?: string | null;
  telefoneMascarado?: string | null;
  emailMascarado?: string | null;
  endereco?: string | null;
  cidade: string | null;
  ativo: boolean;
  idLocal?: string | null;
  /** Só o tipo vem na lista; o número do documento nunca (HU-30, FR-004; HU-32, FR-007). */
  tipoDocumento?: "CPF" | "CNPJ" | null;
  /** Na resposta da edição: quantos contratos, recibos e propostas já emitidos não mudam com a correção (HU-32, FR-019). */
  documentosJaEmitidos?: number;
};

/** Detalhe de um cliente (`GET /api/clientes/{id}`): documento mascarado e o endereço completo. Nunca vai para a cópia local. */
export type ClienteCompleto = Cliente & {
  documentoMascarado: string | null;
  numero: string | null;
  bairro: string | null;
  uf: string | null;
  cep: string | null;
};

export type ClienteForm = {
  nome: string;
  telefone: string;
  email: string;
  /** Logradouro. */
  endereco: string;
  cidade: string;
  documento: string;
  numero: string;
  bairro: string;
  uf: string;
  cep: string;
};

export const UFS = ["AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO"] as const;

export type HistoricoItem = {
  tipo: "ORCAMENTO" | "OBRA";
  id: number;
  titulo: string;
  situacao: string;
  valor?: string | null;
  data: string;
};

export const MSG_CLIENTES = {
  semConexao: "Sem conexão. Conecte-se para alterar este cliente.",
  semConexaoLista: "Sem conexão. Conecte-se para ver os clientes.",
  erro: "Não foi possível concluir agora. Tente novamente.",
  carregar: "Não foi possível carregar os clientes. Tente novamente.",
  nenhum: "Nenhum cliente encontrado.",
  semHistorico: "Nenhum orçamento ou obra ainda.",
  nomeObrigatorio: "Informe o nome do cliente.",
  nomeLongo: "O nome deve ter no máximo 120 caracteres.",
  telefone: "Informe um telefone com DDD, de 10 ou 11 números.",
  email: "Informe um e-mail válido.",
  enderecoLongo: "O logradouro deve ter no máximo 200 caracteres.",
  cidadeLonga: "A cidade deve ter no máximo 80 caracteres.",
  numeroLongo: "O número deve ter no máximo 10 caracteres.",
  bairroLongo: "O bairro deve ter no máximo 80 caracteres.",
  uf: "Informe uma UF válida.",
  cep: "O CEP deve ter 8 números.",
  carregarDados: "Não foi possível carregar os dados do cliente. Tente novamente.",
  vinculo: "Este cliente tem orçamentos ou obras e não pode ser removido. Você pode desativá-lo.",
} as const;

const textos = { semConexao: MSG_CLIENTES.semConexao, falhaGenerica: MSG_CLIENTES.erro };

function chamar<T>(caminho: string, init: RequestInit = {}, falha: string = MSG_CLIENTES.erro) {
  return executarRecurso<T>("/api/clientes", caminho, init, {
    semConexao: textos.semConexao,
    falhaGenerica: falha,
  });
}

/** Lista todos os clientes, ativos e desativados; a tela filtra e busca no aparelho. */
export function listarClientes(): Promise<Resultado<Cliente[]>> {
  return executarRecurso<Cliente[]>(
    "/api/clientes",
    "?incluirDesativados=true",
    {},
    { semConexao: MSG_CLIENTES.semConexaoLista, falhaGenerica: MSG_CLIENTES.carregar },
  );
}

/** Texto vazio vira nulo: só o nome é obrigatório. */
function corpo(f: ClienteForm) {
  const vazioNulo = (t: string) => (t.trim() === "" ? null : t.trim());
  return JSON.stringify({
    nome: f.nome.trim(),
    telefone: vazioNulo(f.telefone),
    email: vazioNulo(f.email),
    endereco: vazioNulo(f.endereco),
    cidade: vazioNulo(f.cidade),
    documento: documentoParaEnvio(f.documento),
    numero: vazioNulo(f.numero),
    bairro: vazioNulo(f.bairro),
    uf: vazioNulo(f.uf),
    cep: vazioNulo(f.cep.replace(/\D/g, "")),
  });
}

/**
 * Busca por POST: o termo digitado é dado pessoal e não pode ir na URL (HU-32, FR-006). Nome por parte; telefone, e-mail e
 * documento por igualdade exata, no servidor. Devolve a lista mascarada.
 */
export function buscarClientes(termo: string, incluirDesativados: boolean) {
  return executarRecurso<Cliente[]>(
    "/api/clientes",
    "/busca",
    { method: "POST", body: JSON.stringify({ termo: termo.trim(), incluirDesativados }) },
    { semConexao: MSG_CLIENTES.semConexaoLista, falhaGenerica: MSG_CLIENTES.carregar },
  );
}

/** Documento completo, por chamada própria ("Mostrar"). Nunca vai para a cópia local nem para o cache (HU-32, FR-007). */
export function documentoDoCliente(id: number) {
  return chamar<{ documento: string }>(`/${id}/documento`, {}, MSG_CLIENTES.carregarDados);
}

/** Detalhe com documento mascarado e endereço completo. A resposta não é guardada no aparelho. */
export function buscarCliente(id: number) {
  return chamar<ClienteCompleto>(`/${id}`, {}, MSG_CLIENTES.carregarDados);
}

export function criarCliente(f: ClienteForm) {
  return chamar<Cliente>("", { method: "POST", body: corpo(f) });
}

export function editarCliente(id: number, f: ClienteForm) {
  return chamar<Cliente>(`/${id}`, { method: "PUT", body: corpo(f) });
}

export function desativarCliente(id: number) {
  return chamar<Cliente>(`/${id}/desativar`, { method: "POST" });
}

export function reativarCliente(id: number) {
  return chamar<Cliente>(`/${id}/reativar`, { method: "POST" });
}

export function removerCliente(id: number) {
  return chamar<null>(`/${id}`, { method: "DELETE" });
}

export function historicoCliente(id: number) {
  return chamar<HistoricoItem[]>(`/${id}/historico`);
}
