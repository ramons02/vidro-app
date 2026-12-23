import { executarRecurso } from "@/lib/recurso";
import type { LinhaAluminio } from "@/lib/linhas/tipos";
import { ordenarPorNome } from "@/lib/clientes/normalizarBusca";
import { carregarBiblioteca } from "@/lib/tipologias/cache";
import type { Tipologia } from "@/lib/tipologias/tipos";
import type { EsquadriaLocal } from "./tipos";

/**
 * Parâmetros da esquadria para calcular sem conexão (HU-12, FR-014): tipologias de alumínio, linhas e cores,
 * guardados no aparelho. Tipologias e linhas usam a cópia da biblioteca (HU-08); as cores têm cópia própria.
 * Enquanto a base offline completa (HU-22) não existe, tudo fica no armazenamento do navegador.
 */
const CHAVE_CORES = "vidro-offline:cores";

export type Cor = { id: number; nome: string };

export type Parametros = {
  /** Tipologias de alumínio ativas. */
  tipologias: Tipologia[];
  /** Todas as linhas, ativas ou não, para reconhecer as que foram inativadas. */
  linhas: LinhaAluminio[];
  cores: Cor[];
  /** Sem biblioteca guardada e sem conexão. */
  semBiblioteca: boolean;
  semCores: boolean;
};

export type CargaParametros = { estado: "ok"; parametros: Parametros } | { estado: "sessao" };

export const MSG_PARAMETROS = {
  semBiblioteca: "Sem tipologias e linhas salvas neste aparelho. Conecte-se uma vez para carregar.",
  semCores: "Sem lista de cores salva neste aparelho. Conecte-se uma vez para carregar.",
  semTipologia: "Nenhuma tipologia de alumínio cadastrada. Cadastre em Tipologias.",
  tipologiaInvalida: "Tipologia inválida. Escolha uma tipologia de alumínio.",
  linhaInativa: "Linha inativa. Escolha outra linha.",
  corInvalida: "Cor inválida.",
  bloco: "Informe a tipologia, a linha e a cor.",
} as const;

type CopiaCores = { cores: Cor[]; atualizadoEm: string };

function lerCores(): Cor[] | null {
  try {
    const bruto = window.localStorage.getItem(CHAVE_CORES);
    return bruto ? (JSON.parse(bruto) as CopiaCores).cores : null;
  } catch {
    return null;
  }
}

function gravarCores(cores: Cor[]) {
  try {
    window.localStorage.setItem(CHAVE_CORES, JSON.stringify({ cores, atualizadoEm: new Date().toISOString() } satisfies CopiaCores));
  } catch {
    // Sem espaço ou armazenamento bloqueado: segue com os dados em memória.
  }
}

async function carregarCores(): Promise<{ estado: "ok"; cores: Cor[] | null } | { estado: "sessao" }> {
  const copia = lerCores();
  if (!navigator.onLine) return { estado: "ok", cores: copia };
  const r = await executarRecurso<Cor[]>(
    "/api/cores-aluminio",
    "",
    {},
    { semConexao: MSG_PARAMETROS.semCores, falhaGenerica: MSG_PARAMETROS.semCores },
  );
  if (r.ok) {
    const cores = r.dados ?? [];
    gravarCores(cores);
    return { estado: "ok", cores };
  }
  if (r.tipo === "sessao") return { estado: "sessao" };
  return { estado: "ok", cores: copia };
}

/** Tipologias de alumínio, linhas e cores: da rede quando há conexão (atualizando a cópia) e do aparelho quando não há. */
export async function carregarParametros(): Promise<CargaParametros> {
  const [b, c] = await Promise.all([carregarBiblioteca(), carregarCores()]);
  if (b.estado === "sessao" || c.estado === "sessao") return { estado: "sessao" };
  const dados = b.estado === "ok" ? b.dados : b.estado === "falha" ? b.dados : null;
  return {
    estado: "ok",
    parametros: {
      tipologias: ordenarPorNome((dados?.tipologias ?? []).filter((t) => t.ativo && t.categoria === "ALUMINIO")),
      linhas: dados?.linhas ?? [],
      cores: c.cores ?? [],
      semBiblioteca: dados === null,
      semCores: c.cores === null,
    },
  };
}

/** Linhas ativas em ordem alfabética, para escolher. */
export function linhasAtivas(p: Parametros): LinhaAluminio[] {
  return ordenarPorNome(p.linhas.filter((l) => l.ativo));
}

/**
 * Completa o que falta na escolha da esquadria: a tipologia preferida (por exemplo, a que veio da biblioteca) ou a
 * primeira; a linha da própria tipologia, se ativa, ou a primeira ativa; a primeira cor. O que já foi escolhido fica.
 */
export function escolhasPadrao(atual: EsquadriaLocal | undefined, p: Parametros, tipologiaPreferida?: number | null): EsquadriaLocal {
  const tipologiaId = atual?.tipologiaId ?? (p.tipologias.some((t) => t.id === tipologiaPreferida) ? (tipologiaPreferida ?? null) : (p.tipologias[0]?.id ?? null));
  const tipologia = p.tipologias.find((t) => t.id === tipologiaId);
  const ativas = linhasAtivas(p);
  const daTipologia = ativas.find((l) => l.id === tipologia?.linhaAluminioId);
  return {
    tipologiaId,
    linhaId: atual?.linhaId ?? daTipologia?.id ?? ativas[0]?.id ?? null,
    corId: atual?.corId ?? p.cores[0]?.id ?? null,
  };
}
