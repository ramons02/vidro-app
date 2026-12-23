import type { LinhaAluminio } from "@/lib/linhas/tipos";
import type { Material } from "@/lib/materiais/api";
import { doServidor } from "@/lib/orcamentos/servidor";
import { lerRascunhos } from "@/lib/orcamentos/local";
import type { OrcamentoDTO, OrcamentoLocal } from "@/lib/orcamentos/tipos";
import { executarRecurso } from "@/lib/recurso";
import type { Tipologia } from "@/lib/tipologias/tipos";
import { lerLinhasLocais, gravarLinhasLocais, lerTipologiasLocais, gravarTipologiasLocais } from "@/lib/tipologias/cache";
import { lerCopia as lerMateriais } from "@/lib/calculadora/vidros";
import { gravarCopiaClientes, lerCopiaClientes, type ClienteLocal } from "./clientes";
import { registrarAviso } from "./conflitos";
import { dispositivoId, gravarItem, lerItem } from "./db";

/** Base de sincronização como a API devolve (contrato `GET /api/sincronizacao/base`). */
export type BaseDTO = {
  geradaEm: string;
  completa: boolean;
  clientes: { id: number; nome: string; telefone: string | null; endereco: string | null; cidade: string | null }[];
  materiais: { id: number; nome: string; categoria: Material["categoria"]; unidade: Material["unidade"]; preco: string; espessuraMm?: number | null; temperado?: boolean }[];
  linhas: { id: number; nome: string; precoMetro: string; trespasseCm: string; descontoAlturaCm: string; descontoVidroLarguraCm?: string | null; descontoVidroAlturaCm?: string | null }[];
  tipologias: (Omit<Tipologia, "ativo"> & { ativo?: boolean })[];
  orcamentos: { orcamento: OrcamentoDTO; editadoEm: string }[];
  removidos: { clientes: number[]; materiais: number[]; linhas: number[]; tipologias: number[]; orcamentos: number[] };
  avisos: { orcamentoId: number; mensagem: string }[];
};

export type ResultadoBase = { estado: "ok" } | { estado: "sessao" } | { estado: "rede" } | { estado: "erro" };

const TEXTOS = { semConexao: "Sem conexão.", falhaGenerica: "Não foi possível atualizar os dados do aparelho." };

export function ultimaSincronizacao(): string | null {
  return lerItem<string>("meta", "ultimaSincronizacao");
}

/** Itens que a API deixou de trazer ficam guardados como inativos, para o aparelho reconhecer o que saiu de uso. */
function aplicarLista<T extends { id: number; ativo: boolean }>(atual: T[], novos: T[], removidos: number[], completa: boolean): T[] {
  const mapa = new Map<number, T>(atual.map((x) => [x.id, x]));
  if (completa) for (const [id, x] of mapa) mapa.set(id, { ...x, ativo: false });
  for (const n of novos) mapa.set(n.id, n);
  for (const id of removidos) {
    const x = mapa.get(id);
    if (x) mapa.set(id, { ...x, ativo: false });
  }
  return [...mapa.values()];
}

function aplicarClientes(b: BaseDTO) {
  const copia = lerCopiaClientes();
  const atuais = copia?.clientes ?? [];
  const pendentes = atuais.filter((c) => c.pendente);
  const oficiais = atuais.filter((c) => !c.pendente);
  const novos: ClienteLocal[] = b.clientes.map((c) => ({ id: c.id, nome: c.nome, telefone: c.telefone, email: null, endereco: c.endereco, cidade: c.cidade, ativo: true, idLocal: null }));
  const mesclados = aplicarLista(oficiais, novos, b.removidos.clientes, b.completa);
  // Na base completa, o que não veio foi removido ou desativado: some em vez de ficar como desativado.
  const finais = b.completa ? mesclados.filter((c) => c.ativo) : mesclados;
  gravarCopiaClientes([...finais, ...pendentes], b.geradaEm);
}

function aplicarMateriais(b: BaseDTO) {
  const atual = lerMateriais()?.materiais ?? [];
  const novos: Material[] = b.materiais.map((m) => ({
    id: m.id,
    nome: m.nome,
    categoria: m.categoria,
    unidade: m.unidade,
    preco: m.preco,
    precoAtualizadoEm: null,
    ativo: true,
    emUso: false,
    espessuraMm: m.espessuraMm ?? null,
    temperado: m.temperado ?? false,
  }));
  // Materiais e clientes só vêm alterados; a base completa traz todos os ativos.
  const lista = aplicarLista(atual, novos, b.removidos.materiais, b.completa);
  gravarItem("materiais", "lista", { materiais: lista, atualizadoEm: b.geradaEm });
}

function aplicarLinhas(b: BaseDTO) {
  const atual = lerLinhasLocais() ?? [];
  const novas: LinhaAluminio[] = b.linhas.map((l) => ({
    id: l.id,
    nome: l.nome,
    precoMetro: l.precoMetro,
    trespasseCm: l.trespasseCm,
    descontoAlturaCm: l.descontoAlturaCm,
    descontoVidroLarguraCm: l.descontoVidroLarguraCm ?? null,
    descontoVidroAlturaCm: l.descontoVidroAlturaCm ?? null,
    ativo: true,
    dataHoraCriacao: atual.find((x) => x.id === l.id)?.dataHoraCriacao ?? b.geradaEm,
    dataHoraAtualizacao: b.geradaEm,
  }));
  // A API sempre envia todas as linhas ativas: as que não vieram foram inativadas.
  gravarLinhasLocais(aplicarLista(atual, novas, b.removidos.linhas, true));
}

function aplicarTipologias(b: BaseDTO) {
  const atual = lerTipologiasLocais() ?? [];
  const novas: Tipologia[] = b.tipologias.map((t) => ({ ...t, ativo: t.ativo ?? true }));
  gravarTipologiasLocais(aplicarLista(atual, novas, b.removidos.tipologias, true).filter((t) => t.ativo));
}

/** Rascunhos do servidor entram na base local; o que está pendente no aparelho nunca é sobrescrito. */
function aplicarOrcamentos(b: BaseDTO) {
  const locais = lerRascunhos();
  const porLocal = new Map<string, OrcamentoLocal>(locais.map((o) => [o.idLocal, o]));
  let mudou = false;
  for (const { orcamento } of b.orcamentos) {
    const existente = porLocal.get(orcamento.idLocal) ?? locais.find((o) => o.idServidor === orcamento.id);
    if (existente && !existente.sincronizado) continue;
    const novo = doServidor(orcamento);
    porLocal.set(novo.idLocal, existente ? { ...novo, idLocal: existente.idLocal } : novo);
    mudou = true;
  }
  // Orçamento que deixou de ser rascunho no servidor: a cópia sincronizada sai da base de rascunhos.
  const saiu = new Set(b.removidos.orcamentos);
  for (const [chave, o] of porLocal) {
    if (o.sincronizado && o.idServidor !== undefined && saiu.has(o.idServidor)) {
      porLocal.delete(chave);
      mudou = true;
    }
  }
  if (!mudou) return;
  gravarItem("orcamentos", "lista", [...porLocal.values()]);
}

function aplicarAvisos(b: BaseDTO) {
  for (const a of b.avisos) {
    registrarAviso({ chave: `base-${a.orcamentoId}-${b.geradaEm}`, idLocal: null, orcamentoId: a.orcamentoId, motivo: a.mensagem, copia: null });
  }
}

/**
 * Baixa a base completa (primeira vez) ou só o que mudou desde a última sincronização, e atualiza os dados locais
 * (FR-003, FR-022, FR-027). Sem sessão ou sem rede, não mexe na base.
 */
export async function baixarBase(): Promise<ResultadoBase> {
  const desde = ultimaSincronizacao();
  const q = new URLSearchParams();
  if (desde) q.set("desde", desde);
  q.set("dispositivoId", dispositivoId());
  const r = await executarRecurso<BaseDTO>("/api/sincronizacao", `/base?${q.toString()}`, {}, TEXTOS);
  if (!r.ok) {
    if (r.tipo === "sessao") return { estado: "sessao" };
    return { estado: r.tipo === "rede" ? "rede" : "erro" };
  }
  const b = r.dados;
  if (!b) return { estado: "erro" };
  aplicarClientes(b);
  aplicarMateriais(b);
  aplicarLinhas(b);
  aplicarTipologias(b);
  aplicarOrcamentos(b);
  aplicarAvisos(b);
  gravarItem("meta", "ultimaSincronizacao", b.geradaEm);
  return { estado: "ok" };
}
