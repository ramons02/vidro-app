import { listarClientes, type Cliente } from "./api";
import { ordenarPorNome } from "./normalizarBusca";

/**
 * Cópia local dos clientes para escolher o cliente do orçamento sem conexão (HU-11).
 * Enquanto a base offline completa (HU-22) não existe, fica no armazenamento do navegador.
 */
const CHAVE = "vidro-offline:clientes";

type Copia = { clientes: Cliente[]; atualizadoEm: string };

export function lerClientesLocais(): Copia | null {
  try {
    const bruto = window.localStorage.getItem(CHAVE);
    return bruto ? (JSON.parse(bruto) as Copia) : null;
  } catch {
    return null;
  }
}

function gravar(c: Copia) {
  try {
    window.localStorage.setItem(CHAVE, JSON.stringify(c));
  } catch {
    // Sem espaço ou armazenamento bloqueado: segue com os dados em memória.
  }
}

export type CargaClientes =
  | { estado: "ok"; clientes: Cliente[]; local: boolean }
  | { estado: "semLista" }
  | { estado: "sessao" }
  | { estado: "falha" };

/** Clientes da rede quando há conexão (atualizando a cópia) e do aparelho quando não há. Traz ativos e desativados. */
export async function carregarClientes(): Promise<CargaClientes> {
  const copia = lerClientesLocais();
  const daCopia = (): CargaClientes =>
    copia ? { estado: "ok", clientes: ordenarPorNome(copia.clientes), local: true } : { estado: "semLista" };
  if (!navigator.onLine) return daCopia();
  const r = await listarClientes();
  if (r.ok) {
    const lista = r.dados ?? [];
    gravar({ clientes: lista, atualizadoEm: new Date().toISOString() });
    return { estado: "ok", clientes: ordenarPorNome(lista), local: false };
  }
  if (r.tipo === "sessao") return { estado: "sessao" };
  if (copia) return daCopia();
  return r.tipo === "rede" ? { estado: "semLista" } : { estado: "falha" };
}
