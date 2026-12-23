import { useSyncExternalStore } from "react";

/**
 * Estado de rede do app (FR-007, FR-009): os eventos `online` e `offline` do navegador, mais a verificação real por
 * uma requisição curta (o navegador pode dizer "online" sem tráfego) e o andamento da sincronização.
 */
export const TEMPO_LIMITE_MS = 15_000;
/** Arquivo estático servido pelo próprio app e sempre buscado na rede, só para saber se há tráfego. */
export const CAMINHO_SONDA = "/sonda.txt";

export type AndamentoSincronizacao = "ocioso" | "preparando" | "sincronizando" | "concluido";

export type EstadoConexao = {
  /** Eventos do navegador. */
  navegadorOnline: boolean;
  /** A última tentativa de falar com o servidor falhou por rede. */
  semTrafego: boolean;
  andamento: AndamentoSincronizacao;
};

let estado: EstadoConexao = { navegadorOnline: true, semTrafego: false, andamento: "ocioso" };
const ouvintes = new Set<() => void>();
let iniciada = false;
let temporizadorConcluido: ReturnType<typeof setTimeout> | undefined;

const SERVIDOR: EstadoConexao = { navegadorOnline: true, semTrafego: false, andamento: "ocioso" };

function definir(p: Partial<EstadoConexao>) {
  const novo = { ...estado, ...p };
  if (novo.navegadorOnline === estado.navegadorOnline && novo.semTrafego === estado.semTrafego && novo.andamento === estado.andamento) return;
  estado = novo;
  ouvintes.forEach((o) => o());
}

/** Começa a acompanhar os eventos de rede. Idempotente. */
export function iniciarConectividade() {
  if (typeof window === "undefined") return;
  definir({ navegadorOnline: navigator.onLine });
  if (iniciada) return;
  iniciada = true;
  window.addEventListener("online", () => definir({ navegadorOnline: true }));
  window.addEventListener("offline", () => definir({ navegadorOnline: false }));
}

export function estaOnline(): boolean {
  return typeof navigator === "undefined" ? true : navigator.onLine && !estado.semTrafego;
}

export function estadoConexao(): EstadoConexao {
  return estado;
}

/** A sincronização falou com o servidor: há tráfego. */
export function marcarTrafego(ok: boolean) {
  definir({ semTrafego: !ok });
}

export function definirAndamento(a: AndamentoSincronizacao) {
  clearTimeout(temporizadorConcluido);
  definir({ andamento: a });
  if (a === "concluido") temporizadorConcluido = setTimeout(() => definir({ andamento: "ocioso" }), 4000);
}

/** Verificação real: requisição curta, com tempo limite de 15 s (FR-007, FR-009). */
export async function verificarConexao(buscar: typeof fetch = fetch): Promise<boolean> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    marcarTrafego(false);
    return false;
  }
  const controle = new AbortController();
  const t = setTimeout(() => controle.abort(), TEMPO_LIMITE_MS);
  try {
    const r = await buscar(`${CAMINHO_SONDA}?t=${Date.now()}`, { method: "HEAD", cache: "no-store", signal: controle.signal });
    const ok = r.ok;
    marcarTrafego(ok);
    return ok;
  } catch {
    marcarTrafego(false);
    return false;
  } finally {
    clearTimeout(t);
  }
}

function assinar(o: () => void) {
  ouvintes.add(o);
  return () => {
    ouvintes.delete(o);
  };
}

export function useEstadoConexao(): EstadoConexao {
  return useSyncExternalStore(assinar, () => estado, () => SERVIDOR);
}

/** Uso em testes. */
export function reiniciarConectividadeParaTeste() {
  clearTimeout(temporizadorConcluido);
  estado = { navegadorOnline: true, semTrafego: false, andamento: "ocioso" };
  iniciada = false;
  ouvintes.clear();
}
