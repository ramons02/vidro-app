import { executarRecurso, type Resultado } from "@/lib/recurso";

export type { Resultado };

export type Cliente = {
  id: number;
  nome: string;
  telefone: string | null;
  email: string | null;
  endereco: string | null;
  cidade: string | null;
  ativo: boolean;
  idLocal: string | null;
};

export type ClienteForm = {
  nome: string;
  telefone: string;
  email: string;
  endereco: string;
  cidade: string;
};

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
  enderecoLongo: "O endereço deve ter no máximo 200 caracteres.",
  cidadeLonga: "A cidade deve ter no máximo 80 caracteres.",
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
  });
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
