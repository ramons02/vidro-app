export type Usuario = { id: number; nome: string; email: string; perfil: string };

export type LoginDTO = {
  tokenAcesso: string;
  expiraEm: string;
  senhaProvisoria: boolean;
  usuario: Usuario;
};

export type TipoFalha =
  | "email"
  | "credencial"
  | "desativado"
  | "bloqueado"
  | "vencida"
  | "sessao"
  | "rede"
  | "erro";

export type ResultadoLogin =
  | { ok: true; dados: LoginDTO }
  | { ok: false; tipo: TipoFalha; mensagem: string; bloqueadoAte?: string };

export const MSG = {
  email: "Informe um e-mail válido.",
  credencial: "E-mail ou senha inválidos.",
  desativado: "Usuário desativado. Fale com um administrador.",
  semConexao: "Sem conexão. Conecte-se para entrar.",
  sessao: "Sessão expirada. Entre novamente.",
  erroTroca: "Não foi possível salvar a senha agora. Tente novamente.",
  semConexaoRecuperar: "Sem conexão. Conecte-se para recuperar a senha.",
  erroRecuperar: "Não foi possível concluir agora. Tente novamente.",
  linkInvalido: "Este link não é mais válido. Peça um novo link.",
  recuperacaoPedida: "Se o e-mail estiver cadastrado, você receberá o link em instantes.",
  senhaRedefinida: "Senha alterada com sucesso. Entre com a nova senha.",
  semConexaoTroca: "Sem conexão. Conecte-se para salvar a senha.",
  erro: "Não foi possível entrar agora. Tente novamente.",
} as const;

export type ErroCampo = { campo: string; mensagem: string };

export type Envelope<T> = {
  sucesso?: boolean;
  mensagem?: string;
  dados?: T | null;
  erros?: ErroCampo[] | null;
};

/** Chamada à API na mesma origem. Respostas de senha e de usuários nunca vão para o cache do navegador. */
export async function chamarApi<T>(
  caminho: string,
  init: RequestInit & { token?: string } = {},
): Promise<{ status: number; corpo: Envelope<T> }> {
  const { token, headers, ...resto } = init;
  const resposta = await fetch(caminho, {
    credentials: "same-origin",
    cache: "no-store",
    ...resto,
    headers: {
      Accept: "application/json",
      ...(resto.body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
  });
  let corpo: Envelope<T> = {};
  try {
    corpo = (await resposta.json()) as Envelope<T>;
  } catch {
    corpo = {};
  }
  return { status: resposta.status, corpo };
}

function chamar<T>(caminho: string, init: RequestInit & { token?: string } = {}) {
  return chamarApi<T>(`/api/auth/${caminho}`, init);
}

export function minutosRestantes(bloqueadoAte: string, agora = Date.now()): number {
  const ms = new Date(bloqueadoAte).getTime() - agora;
  return Math.max(1, Math.ceil(ms / 60000));
}

function mensagemBloqueio(bloqueadoAte?: string, original?: string): string {
  if (bloqueadoAte && !Number.isNaN(new Date(bloqueadoAte).getTime())) {
    const n = minutosRestantes(bloqueadoAte);
    return `Muitas tentativas. Tente novamente em ${n} ${n === 1 ? "minuto" : "minutos"}.`;
  }
  return original || "Muitas tentativas. Tente novamente em alguns minutos.";
}

function interpretar(status: number, corpo: Envelope<unknown>): ResultadoLogin {
  if (status === 200 && corpo.dados) {
    return { ok: true, dados: corpo.dados as LoginDTO };
  }
  if (status === 400) return { ok: false, tipo: "email", mensagem: MSG.email };
  if (status === 401) return { ok: false, tipo: "credencial", mensagem: MSG.credencial };
  if (status === 403) {
    if (/vencida/i.test(corpo.mensagem ?? "")) {
      return { ok: false, tipo: "vencida", mensagem: corpo.mensagem as string };
    }
    return { ok: false, tipo: "desativado", mensagem: MSG.desativado };
  }
  if (status === 429) {
    const bloqueadoAte = (corpo.dados as { bloqueadoAte?: string } | null | undefined)?.bloqueadoAte;
    return {
      ok: false,
      tipo: "bloqueado",
      mensagem: mensagemBloqueio(bloqueadoAte, corpo.mensagem),
      bloqueadoAte,
    };
  }
  return { ok: false, tipo: "erro", mensagem: MSG.erro };
}

export async function login(
  email: string,
  senha: string,
  manterConectado: boolean,
): Promise<ResultadoLogin> {
  try {
    const { status, corpo } = await chamar<LoginDTO>("login", {
      method: "POST",
      body: JSON.stringify({ email, senha, manterConectado }),
    });
    return interpretar(status, corpo);
  } catch {
    return { ok: false, tipo: "rede", mensagem: MSG.semConexao };
  }
}

export async function renovar(): Promise<ResultadoLogin> {
  try {
    const { status, corpo } = await chamar<LoginDTO>("renovar", { method: "POST" });
    if (status === 401) return { ok: false, tipo: "sessao", mensagem: MSG.sessao };
    return interpretar(status, corpo);
  } catch {
    return { ok: false, tipo: "rede", mensagem: MSG.semConexao };
  }
}

/** Revoga a sessão no servidor. `rede: true` indica falta de conexão (revogação deve ser adiada). */
export async function sair(token: string): Promise<{ ok: boolean; rede: boolean }> {
  try {
    const { status } = await chamar<null>("sair", { method: "POST", token });
    // 401 significa que o token já não vale: a sessão não precisa de revogação por este caminho.
    return { ok: status === 200 || status === 401, rede: false };
  } catch {
    return { ok: false, rede: true };
  }
}

export async function eu(token: string): Promise<Usuario | null> {
  try {
    const { status, corpo } = await chamar<Usuario>("eu", { token });
    return status === 200 && corpo.dados ? (corpo.dados as Usuario) : null;
  } catch {
    return null;
  }
}

export type ResultadoTroca =
  | { ok: true; dados: LoginDTO }
  | { ok: false; tipo: "validacao"; mensagem: string; erros: ErroCampo[] }
  | { ok: false; tipo: "sessao" | "rede" | "erro" | "recusada"; mensagem: string };

/** Troca a senha provisória. Exige o token da sessão restrita. */
export async function trocarSenha(
  token: string,
  senhaNova: string,
  confirmacao: string,
): Promise<ResultadoTroca> {
  try {
    const { status, corpo } = await chamar<LoginDTO>("trocar-senha", {
      method: "POST",
      token,
      body: JSON.stringify({ senhaNova, confirmacao }),
    });
    if (status === 200 && corpo.dados) return { ok: true, dados: corpo.dados as LoginDTO };
    if (status === 400) {
      return {
        ok: false,
        tipo: "validacao",
        mensagem: corpo.mensagem || "Corrija os campos indicados.",
        erros: corpo.erros ?? [],
      };
    }
    if (status === 401) return { ok: false, tipo: "sessao", mensagem: MSG.sessao };
    if (status === 403 || status === 422) {
      return { ok: false, tipo: "recusada", mensagem: corpo.mensagem || MSG.erro };
    }
    return { ok: false, tipo: "erro", mensagem: MSG.erroTroca };
  } catch {
    return { ok: false, tipo: "rede", mensagem: MSG.semConexaoTroca };
  }
}

export type ResultadoPedido =
  | { ok: true; mensagem: string }
  | { ok: false; tipo: "email" | "rede" | "erro"; mensagem: string };

/** Pede o link de recuperação. Para qualquer e-mail válido a API responde sempre a mesma mensagem. */
export async function recuperarSenha(email: string): Promise<ResultadoPedido> {
  try {
    const { status } = await chamar<null>("recuperar-senha", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
    if (status === 200) return { ok: true, mensagem: MSG.recuperacaoPedida };
    if (status === 400) return { ok: false, tipo: "email", mensagem: MSG.email };
    return { ok: false, tipo: "erro", mensagem: MSG.erroRecuperar };
  } catch {
    return { ok: false, tipo: "rede", mensagem: MSG.semConexaoRecuperar };
  }
}

export type ResultadoLink =
  | { ok: true }
  | { ok: false; tipo: "invalido" | "rede" | "erro"; mensagem: string };

export async function validarLink(token: string): Promise<ResultadoLink> {
  try {
    const { status } = await chamar<{ valido: boolean }>("redefinir-senha/validar", {
      method: "POST",
      body: JSON.stringify({ token }),
    });
    if (status === 200) return { ok: true };
    if (status === 410) return { ok: false, tipo: "invalido", mensagem: MSG.linkInvalido };
    return { ok: false, tipo: "erro", mensagem: MSG.erroRecuperar };
  } catch {
    return { ok: false, tipo: "rede", mensagem: MSG.semConexaoRecuperar };
  }
}

export type ResultadoRedefinicao =
  | { ok: true; mensagem: string }
  | { ok: false; tipo: "validacao"; mensagem: string; erros: ErroCampo[] }
  | { ok: false; tipo: "invalido" | "rede" | "erro"; mensagem: string };

export async function redefinirSenha(
  token: string,
  senhaNova: string,
  confirmacao: string,
): Promise<ResultadoRedefinicao> {
  try {
    const { status, corpo } = await chamar<null>("redefinir-senha", {
      method: "POST",
      body: JSON.stringify({ token, senhaNova, confirmacao }),
    });
    if (status === 200) return { ok: true, mensagem: MSG.senhaRedefinida };
    if (status === 400) {
      return {
        ok: false,
        tipo: "validacao",
        mensagem: corpo.mensagem || "Corrija os campos indicados.",
        erros: corpo.erros ?? [],
      };
    }
    if (status === 410) return { ok: false, tipo: "invalido", mensagem: MSG.linkInvalido };
    return { ok: false, tipo: "erro", mensagem: MSG.erroRecuperar };
  } catch {
    return { ok: false, tipo: "rede", mensagem: MSG.semConexaoRecuperar };
  }
}
