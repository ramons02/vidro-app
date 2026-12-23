import { chamarApi, MSG, type ErroCampo } from "@/lib/auth/api";
import { obterToken } from "@/lib/auth/sessao";

export type SituacaoUsuario = "ATIVO" | "DESATIVADO" | "AGUARDANDO_PRIMEIRO_ACESSO";

export type UsuarioLista = {
  id: number;
  nome: string;
  email: string;
  perfil: string;
  situacao: SituacaoUsuario;
  provisoriaVencida: boolean;
  voce: boolean;
};

export const MSG_USUARIOS = {
  semConexao: "Sem conexão. A gestão de usuários exige conexão.",
  erro: "Não foi possível concluir agora. Tente novamente.",
  carregar: "Não foi possível carregar os usuários. Tente novamente.",
} as const;

export type Resultado<T> =
  | { ok: true; dados: T; mensagem: string }
  | {
      ok: false;
      tipo: "validacao" | "recusada" | "sessao" | "rede" | "erro";
      mensagem: string;
      erros: ErroCampo[];
    };

async function executar<T>(
  caminho: string,
  init: RequestInit = {},
  falhaGenerica: string = MSG_USUARIOS.erro,
): Promise<Resultado<T>> {
  const token = obterToken();
  if (!token) return { ok: false, tipo: "sessao", mensagem: MSG.sessao, erros: [] };
  try {
    const { status, corpo } = await chamarApi<T>(`/api/usuarios${caminho}`, { ...init, token });
    const mensagem = corpo.mensagem ?? "";
    if ((status === 200 || status === 201) && corpo.dados !== undefined && corpo.dados !== null) {
      return { ok: true, dados: corpo.dados as T, mensagem };
    }
    if (status === 400) {
      return { ok: false, tipo: "validacao", mensagem: mensagem || falhaGenerica, erros: corpo.erros ?? [] };
    }
    if (status === 401) return { ok: false, tipo: "sessao", mensagem: MSG.sessao, erros: [] };
    if (status === 403 || status === 404 || status === 422) {
      return { ok: false, tipo: "recusada", mensagem: mensagem || falhaGenerica, erros: corpo.erros ?? [] };
    }
    return { ok: false, tipo: "erro", mensagem: falhaGenerica, erros: [] };
  } catch {
    return { ok: false, tipo: "rede", mensagem: MSG_USUARIOS.semConexao, erros: [] };
  }
}

export function listarUsuarios() {
  return executar<UsuarioLista[]>("", {}, MSG_USUARIOS.carregar);
}

export function criarUsuario(dados: { nome: string; email: string; senhaProvisoria: string }) {
  return executar<UsuarioLista>("", { method: "POST", body: JSON.stringify(dados) });
}

export function redefinirSenhaUsuario(id: number) {
  return executar<{ senhaProvisoria: string }>(`/${id}/redefinir-senha`, { method: "POST" });
}

export function desativarUsuario(id: number) {
  return executar<UsuarioLista>(`/${id}/desativar`, { method: "POST" });
}

export function reativarUsuario(id: number) {
  return executar<UsuarioLista>(`/${id}/reativar`, { method: "POST" });
}
