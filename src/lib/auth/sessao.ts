import { useSyncExternalStore } from "react";
import { assumirBaseDoUsuario, limparTudoDoAparelho, registrarUso, usoExpirado } from "@/lib/privacidade/local";
import { renovar, sair as sairNaApi, type LoginDTO, type Usuario } from "./api";

export type Perfil = Usuario & { senhaProvisoria: boolean };

/** O que vai para o `localStorage`: sem e-mail (HU-32, FR-016). O e-mail só vive na memória, vindo do login ou da renovação. */
type PerfilGuardado = Omit<Perfil, "email">;

export type Situacao = "verificando" | "anonimo" | "autenticado";

export type EstadoSessao = {
  situacao: Situacao;
  perfil: Perfil | null;
  /** Verdadeiro quando o app segue aberto com a sessão guardada, sem conseguir renovar por falta de rede. */
  semRede: boolean;
  /** Aviso mostrado na tela de login depois de uma saída sem conexão. */
  aviso: string;
  /** Confirmação passageira exibida na casca do sistema (por exemplo, depois da troca de senha). */
  notificacao: string;
};

const CHAVE_PERFIL = "av_perfil";
const CHAVE_SAIDA_PENDENTE = "av_saida_pendente";
const CHAVE_RASCUNHOS = "av_rascunhos_pendentes";
const MARGEM_MS = 60_000;

export const AVISO_SAIDA_ADIADA =
  "Você saiu neste aparelho. O encerramento no servidor será concluído quando a conexão voltar.";

const INICIAL: EstadoSessao = { situacao: "verificando", perfil: null, semRede: false, aviso: "", notificacao: "" };

let estado: EstadoSessao = INICIAL;
let tokenAcesso: string | null = null;
/** Senha provisória digitada no login: fica só na memória, para a regra "diferente da provisória". */
let provisoriaEmMemoria: string | null = null;
let temporizador: ReturnType<typeof setTimeout> | undefined;
let iniciada = false;
let renovando: Promise<void> | null = null;
const ouvintes = new Set<() => void>();

function definir(parcial: Partial<EstadoSessao>) {
  estado = { ...estado, ...parcial };
  ouvintes.forEach((o) => o());
}

function armazenamento(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function lerPerfil(): Perfil | null {
  const bruto = armazenamento()?.getItem(CHAVE_PERFIL);
  if (!bruto) return null;
  try {
    const p = JSON.parse(bruto) as Partial<PerfilGuardado>;
    if (typeof p.id !== "number" || typeof p.nome !== "string") return null;
    return { id: p.id, nome: p.nome, perfil: p.perfil ?? "", email: "", senhaProvisoria: p.senhaProvisoria === true };
  } catch {
    return null;
  }
}

function perfilDe(dto: LoginDTO): Perfil {
  return { ...dto.usuario, senhaProvisoria: dto.senhaProvisoria };
}

/** Guarda só o perfil: nunca a senha nem o token de renovação (que vive no cookie HttpOnly). */
function guardarPerfil(p: Perfil) {
  const guardado: PerfilGuardado = { id: p.id, nome: p.nome, perfil: p.perfil, senhaProvisoria: p.senhaProvisoria };
  armazenamento()?.setItem(CHAVE_PERFIL, JSON.stringify(guardado));
}

function agendar(expiraEm: string) {
  clearTimeout(temporizador);
  const espera = Math.max(new Date(expiraEm).getTime() - Date.now() - MARGEM_MS, 5_000);
  temporizador = setTimeout(() => void renovarSessao(), espera);
}

function aplicar(dto: LoginDTO) {
  tokenAcesso = dto.tokenAcesso;
  if (!dto.senhaProvisoria) provisoriaEmMemoria = null;
  const perfil = perfilDe(dto);
  guardarPerfil(perfil);
  registrarUso();
  void assumirBaseDoUsuario(perfil.id);
  agendar(dto.expiraEm);
  definir({ situacao: "autenticado", perfil, semRede: false, aviso: "" });
}

function encerrarLocal() {
  clearTimeout(temporizador);
  tokenAcesso = null;
  provisoriaEmMemoria = null;
  armazenamento()?.removeItem(CHAVE_PERFIL);
}

/** Chamada após um login bem-sucedido. `senhaDigitada` só é retida se a conta exige a troca de senha. */
export function iniciarSessao(dto: LoginDTO, senhaDigitada?: string) {
  armazenamento()?.removeItem(CHAVE_SAIDA_PENDENTE);
  provisoriaEmMemoria = dto.senhaProvisoria && senhaDigitada ? senhaDigitada : null;
  aplicar(dto);
}

/** Senha provisória usada no login desta aba, se ainda estiver na memória. */
export function obterProvisoria(): string | null {
  return provisoriaEmMemoria;
}

/** Conclui a troca de senha: abre a sessão completa e avisa na casca do sistema. */
export function concluirTrocaSenha(dto: LoginDTO) {
  aplicar(dto);
  definir({ notificacao: "Senha alterada com sucesso" });
}

/** A sessão deixou de valer no servidor: limpa o aparelho e volta ao login com o aviso. */
export function expirarSessao(aviso: string) {
  encerrarLocal();
  definir({ situacao: "anonimo", perfil: null, semRede: false, aviso, notificacao: "" });
}

export function notificar(texto: string) {
  definir({ notificacao: texto });
}

export function limparNotificacao() {
  if (estado.notificacao) definir({ notificacao: "" });
}

export function obterToken(): string | null {
  return tokenAcesso;
}

export function rascunhosPendentes(): number {
  const n = Number(armazenamento()?.getItem(CHAVE_RASCUNHOS) ?? 0);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** Guarda quantos rascunhos ainda não foram sincronizados, para o aviso ao sair (HU-11). */
export function definirRascunhosPendentes(n: number) {
  try {
    if (n > 0) armazenamento()?.setItem(CHAVE_RASCUNHOS, String(n));
    else armazenamento()?.removeItem(CHAVE_RASCUNHOS);
  } catch {
    // Armazenamento bloqueado: o aviso ao sair apenas não aparece.
  }
}

/** Renova em segundo plano. Sem rede, mantém o app aberto com o perfil guardado. */
export function renovarSessao(): Promise<void> {
  if (renovando) return renovando;
  renovando = (async () => {
    const r = await renovar();
    if (r.ok) {
      aplicar(r.dados);
    } else if (r.tipo === "rede" || r.tipo === "erro") {
      // Sem rede (ou falha do servidor): segue com a sessão guardada e tenta de novo depois.
      definir({ semRede: true });
      clearTimeout(temporizador);
      temporizador = setTimeout(() => void renovarSessao(), 30_000);
    } else {
      encerrarLocal();
      definir({ situacao: "anonimo", perfil: null, semRede: false });
    }
  })().finally(() => {
    renovando = null;
  });
  return renovando;
}

async function concluirSaidaPendente() {
  if (!armazenamento()?.getItem(CHAVE_SAIDA_PENDENTE)) return;
  const r = await renovar();
  if (r.ok) {
    const s = await sairNaApi(r.dados.tokenAcesso);
    if (s.ok) armazenamento()?.removeItem(CHAVE_SAIDA_PENDENTE);
  } else if (r.tipo !== "rede" && r.tipo !== "erro") {
    // Cookie já inválido: nada a revogar.
    armazenamento()?.removeItem(CHAVE_SAIDA_PENDENTE);
  }
}

/** Lê a sessão guardada e confirma com o servidor. Chamar uma vez ao montar o app. */
export function iniciar() {
  if (iniciada || typeof window === "undefined") return;
  iniciada = true;
  window.addEventListener("online", () => {
    if (estado.situacao === "autenticado" && estado.semRede) void renovarSessao();
    void concluirSaidaPendente();
  });
  const perfil = lerPerfil();
  if (perfil && usoExpirado()) {
    // Mais de 30 dias sem abrir o app: apaga os dados do aparelho e pede o login de novo (HU-32, FR-017).
    void limparTudoDoAparelho();
    definir({ situacao: "anonimo", aviso: "" });
    return;
  }
  if (perfil) registrarUso();
  if (!perfil) {
    definir({ situacao: "anonimo" });
    void concluirSaidaPendente();
    return;
  }
  definir({ situacao: "autenticado", perfil });
  void renovarSessao();
}

/** Encerra a sessão. Sem conexão, limpa o aparelho e adia a revogação no servidor. */
export async function sair(): Promise<{ adiada: boolean }> {
  const token = tokenAcesso;
  let adiada = false;
  if (token) {
    const r = await sairNaApi(token);
    adiada = !r.ok && r.rede;
  } else {
    adiada = true;
  }
  if (adiada) armazenamento()?.setItem(CHAVE_SAIDA_PENDENTE, "1");
  encerrarLocal();
  // Ao sair, o aparelho é esvaziado: IndexedDB, chave, caches do app e dados do `localStorage` (HU-22 e HU-32, FR-017).
  await limparTudoDoAparelho();
  definir({
    situacao: "anonimo",
    perfil: null,
    semRede: false,
    aviso: adiada ? AVISO_SAIDA_ADIADA : "",
  });
  return { adiada };
}

export function limparAviso() {
  if (estado.aviso) definir({ aviso: "" });
}

function assinar(o: () => void) {
  ouvintes.add(o);
  return () => {
    ouvintes.delete(o);
  };
}

export function useSessao(): EstadoSessao {
  return useSyncExternalStore(assinar, () => estado, () => INICIAL);
}

/** Uso em testes. */
export function reiniciarParaTeste() {
  clearTimeout(temporizador);
  tokenAcesso = null;
  provisoriaEmMemoria = null;
  iniciada = false;
  renovando = null;
  estado = INICIAL;
  ouvintes.clear();
}
