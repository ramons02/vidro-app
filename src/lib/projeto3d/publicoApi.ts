import { MSG_3D, numero, type ItemProjeto3d, type ProjetoPublico } from "./tipos";

export type ResultadoPublico = { ok: true; dados: ProjetoPublico } | { ok: false; tipo: "invalido" | "rede" | "erro" };

/** Token de 256 bits em base64 sem preenchimento: 43 caracteres (FR-001). */
const FORMATO_TOKEN = /^[A-Za-z0-9_-]{43}$/;

type ItemBruto = Record<string, unknown>;

function deItem(i: ItemBruto): ItemProjeto3d {
  return {
    tipo: i.tipo === "ESQUADRIA" ? "ESQUADRIA" : "VIDRO",
    rotulo: String(i.rotulo ?? ""),
    folhas: i.folhas === null || i.folhas === undefined ? null : numero(i.folhas),
    corPerfil: i.corPerfil ? String(i.corPerfil) : null,
    vidro: String(i.vidro ?? ""),
    larguraCm: numero(i.larguraCm),
    alturaCm: numero(i.alturaCm),
    quantidade: numero(i.quantidade),
    modelo: i.modelo ? String(i.modelo) : null,
    categoria: i.categoria ? String(i.categoria) : null,
    modeloPeca: i.modeloPeca ? String(i.modeloPeca) : null,
    corFerragem: i.corFerragem ? String(i.corFerragem) : null,
  };
}

export function urlFotoPublica(token: string): string {
  return `/api/publico/projeto-3d/${token}/foto`;
}

/**
 * Leitura pública do projeto: sem credenciais, sem cabeçalho de autorização, sem referenciador e sem cache.
 * Token mal formado nem sai do aparelho: o resultado é o mesmo do 404 (FR-013). O token nunca vai para log.
 */
export async function buscarProjetoPublico(token: string): Promise<ResultadoPublico> {
  if (!FORMATO_TOKEN.test(token)) return { ok: false, tipo: "invalido" };
  try {
    const r = await fetch(`/api/publico/projeto-3d/${token}`, {
      method: "GET",
      credentials: "omit",
      cache: "no-store",
      referrerPolicy: "no-referrer",
      headers: { Accept: "application/json" },
    });
    if (r.status === 404) return { ok: false, tipo: "invalido" };
    if (!r.ok) return { ok: false, tipo: "erro" };
    const corpo = (await r.json()) as { dados?: { empresa?: string; itens?: ItemBruto[]; ambiente?: Record<string, unknown> | null } };
    const d = corpo.dados;
    if (!d || !Array.isArray(d.itens) || d.itens.length === 0) return { ok: false, tipo: "erro" };
    const a = d.ambiente;
    return {
      ok: true,
      dados: {
        empresa: d.empresa ?? "",
        itens: d.itens.map(deItem),
        ambiente: a
          ? {
              indiceItem: numero(a.indiceItem),
              x: numero(a.x),
              y: numero(a.y),
              largura: numero(a.largura),
              rotacao: numero(a.rotacao),
              giro: numero(a.giro),
              larguraPx: numero(a.larguraPx),
              alturaPx: numero(a.alturaPx),
            }
          : null,
      },
    };
  } catch {
    return { ok: false, tipo: "rede" };
  }
}

export { MSG_3D };
