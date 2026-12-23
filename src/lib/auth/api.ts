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
  erro: "Não foi possível entrar agora. Tente novamente.",
} as const;

type Envelope<T> = {
  sucesso?: boolean;
  mensagem?: string;
  dados?: T | null;
};

async function chamar<T>(
  caminho: string,
  init: RequestInit & { token?: string } = {},
): Promise<{ status: number; corpo: Envelope<T> }> {
  const { token, headers, ...resto } = init;
  const resposta = await fetch(`/api/auth/${caminho}`, {
    credentials: "same-origin",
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
  if (status === 403) return { ok: false, tipo: "desativado", mensagem: MSG.desativado };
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
