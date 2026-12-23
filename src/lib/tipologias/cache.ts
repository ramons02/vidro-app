import { listarLinhas } from "@/lib/linhas/api";
import type { LinhaAluminio } from "@/lib/linhas/tipos";
import { listarTipologias } from "./api";
import type { Tipologia } from "./tipos";

/**
 * Cópia local da biblioteca e das linhas para consulta sem conexão (FR-009).
 * Enquanto a base offline completa (HU-22) não existe, a cópia fica no armazenamento do navegador,
 * com a mesma interface que o módulo offline passará a oferecer.
 */
const CHAVE_TIPOLOGIAS = "vidro-offline:tipologias";
const CHAVE_LINHAS = "vidro-offline:linhas";

function ler<T>(chave: string): T | null {
  try {
    const bruto = window.localStorage.getItem(chave);
    return bruto ? (JSON.parse(bruto) as T) : null;
  } catch {
    return null;
  }
}

function gravar(chave: string, valor: unknown) {
  try {
    window.localStorage.setItem(chave, JSON.stringify(valor));
  } catch {
    // Sem espaço ou armazenamento bloqueado: a tela segue com os dados em memória.
  }
}

export const lerTipologiasLocais = () => ler<Tipologia[]>(CHAVE_TIPOLOGIAS);
export const gravarTipologiasLocais = (l: Tipologia[]) => gravar(CHAVE_TIPOLOGIAS, l);
export const lerLinhasLocais = () => ler<LinhaAluminio[]>(CHAVE_LINHAS);
export const gravarLinhasLocais = (l: LinhaAluminio[]) => gravar(CHAVE_LINHAS, l);

/** Depois de salvar ou excluir, a cópia local acompanha o servidor (FR-016). */
export function incluirTipologiaLocal(t: Tipologia) {
  const atual = lerTipologiasLocais() ?? [];
  gravarTipologiasLocais([t, ...atual.filter((x) => x.id !== t.id)]);
}

export function removerTipologiaLocal(id: number) {
  const atual = lerTipologiasLocais();
  if (atual) gravarTipologiasLocais(atual.filter((x) => x.id !== id));
}

export type Biblioteca = { tipologias: Tipologia[]; linhas: LinhaAluminio[] };

export type Carga =
  | { estado: "ok"; dados: Biblioteca; local: boolean }
  | { estado: "sessao" }
  | { estado: "semCopia" }
  | { estado: "falha"; dados: Biblioteca | null };

/** Biblioteca e linhas: da rede quando há conexão (atualizando a cópia) e do aparelho quando não há. */
export async function carregarBiblioteca(): Promise<Carga> {
  const tipologiasLocais = lerTipologiasLocais();
  const linhasLocais = lerLinhasLocais() ?? [];
  const copia: Biblioteca | null = tipologiasLocais ? { tipologias: tipologiasLocais, linhas: linhasLocais } : null;

  if (!navigator.onLine) {
    return copia ? { estado: "ok", dados: copia, local: true } : { estado: "semCopia" };
  }
  const r = await listarTipologias();
  if (!r.ok) {
    if (r.tipo === "sessao") return { estado: "sessao" };
    if (r.tipo === "rede" && !copia) return { estado: "semCopia" };
    return { estado: "falha", dados: copia };
  }
  const tipologias = r.dados ?? [];
  gravarTipologiasLocais(tipologias);
  const lr = await listarLinhas();
  let linhas = linhasLocais;
  if (lr.ok) {
    linhas = lr.dados ?? [];
    gravarLinhasLocais(linhas);
  }
  return { estado: "ok", dados: { tipologias, linhas }, local: false };
}
