import { carregarClientes } from "@/lib/clientes/cache";
import type { ClienteLocal } from "@/lib/offline/clientes";
import { carregarVidros, lerCopia } from "@/lib/calculadora/vidros";
import type { Material } from "@/lib/materiais/api";

export type Catalogo = {
  clientes: ClienteLocal[];
  /** Todos os materiais conhecidos, ativos ou não, para reconhecer o que foi inativado. */
  materiais: Material[];
  /** Vidros ativos em m², em ordem alfabética. */
  vidros: Material[];
  semClientes: boolean;
  falhaClientes: boolean;
  semVidros: boolean;
  /** Dados lidos do aparelho, sem conexão. */
  local: boolean;
};

export type CargaCatalogo = { estado: "ok"; catalogo: Catalogo } | { estado: "sessao" };

/** Clientes e materiais para montar o orçamento: da rede quando há conexão e do aparelho quando não há. */
export async function carregarCatalogo(): Promise<CargaCatalogo> {
  const [c, v] = await Promise.all([carregarClientes(), carregarVidros()]);
  if (c.estado === "sessao" || v.estado === "sessao") return { estado: "sessao" };
  return {
    estado: "ok",
    catalogo: {
      clientes: c.estado === "ok" ? c.clientes : [],
      materiais: lerCopia()?.materiais ?? [],
      vidros: v.estado === "ok" ? v.vidros : [],
      semClientes: c.estado === "semLista",
      falhaClientes: c.estado === "falha",
      semVidros: v.estado === "semLista",
      local: (c.estado === "ok" && c.local) || (v.estado === "ok" && v.local),
    },
  };
}
