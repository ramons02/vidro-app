import { gravarCopiaClientes, lerCopiaClientes, mesclarComPendentes, type ClienteLocal, type CopiaClientes } from "@/lib/offline/clientes";
import { listarClientes } from "./api";
import { ordenarPorNome } from "./normalizarBusca";

/**
 * Cópia local dos clientes para escolher o cliente do orçamento e consultar sem conexão (HU-11, HU-22).
 * Fica no armazém `clientes` da base local, só com nome, telefone, endereço e cidade (FR-018).
 */
export function lerClientesLocais(): CopiaClientes | null {
  return lerCopiaClientes();
}

export type CargaClientes =
  | { estado: "ok"; clientes: ClienteLocal[]; local: boolean }
  | { estado: "semLista" }
  | { estado: "sessao" }
  | { estado: "falha" };

/** Clientes da rede quando há conexão (atualizando a cópia) e do aparelho quando não há. Traz ativos e desativados. */
export async function carregarClientes(): Promise<CargaClientes> {
  const copia = lerCopiaClientes();
  const daCopia = (): CargaClientes =>
    copia ? { estado: "ok", clientes: ordenarPorNome(copia.clientes), local: true } : { estado: "semLista" };
  if (!navigator.onLine) return daCopia();
  const r = await listarClientes();
  if (r.ok) {
    const lista = mesclarComPendentes(r.dados ?? []);
    gravarCopiaClientes(lista);
    return { estado: "ok", clientes: ordenarPorNome(lista), local: false };
  }
  if (r.tipo === "sessao") return { estado: "sessao" };
  if (copia) return daCopia();
  return r.tipo === "rede" ? { estado: "semLista" } : { estado: "falha" };
}
