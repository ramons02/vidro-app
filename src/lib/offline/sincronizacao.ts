import { obterToken } from "@/lib/auth/sessao";
import { buscarOrcamento } from "@/lib/orcamentos/api";
import { gravarRascunho, lerRascunho, lerRascunhos } from "@/lib/orcamentos/local";
import { doServidor, mesclarResposta } from "@/lib/orcamentos/servidor";
import type { OrcamentoDTO } from "@/lib/orcamentos/tipos";
import { executarRecurso } from "@/lib/recurso";
import { baixarBase, ultimaSincronizacao } from "./base";
import { confirmarClienteCriado } from "./clientes";
import { definirAndamento, estadoConexao, marcarTrafego, TEMPO_LIMITE_MS } from "./conectividade";
import { MSG_NAO_RASCUNHO, registrarAviso } from "./conflitos";
import { dispositivoId, gravarItem, lerItem } from "./db";
import { emEnvioDireto } from "./emEnvio";
import {
  atualizarOperacao,
  lerOperacao,
  listarFila,
  marcarComErro,
  marcarEnviando,
  prontasParaEnvio,
  proximaEspera,
  quantidadeNaFila,
  recuperarEnviando,
  registrarFalha,
  removerOperacao,
  type OperacaoFila,
} from "./fila";
import { reconciliarFila } from "./rascunhos";

export const TAMANHO_LOTE = 50;
export const INTERVALO_MS = 30_000;
const NOME_TRAVA = "vidro-sincronizacao";

export type ResultadoCiclo = "ok" | "semConexao" | "sessao" | "falha" | "ocupado";

/** Resposta de uma operação, como a API devolve (contrato `POST /api/sincronizacao/operacoes`). */
export type ResultadoOperacaoDTO = {
  chave: string;
  resultado: "APLICADA" | "APLICADA_COM_AVISO" | "DESCARTADA_POR_CONFLITO" | "REJEITADA";
  orcamentoId: number | null;
  numeroFormatado: string | null;
  versao: number | null;
  valorTotal: string | null;
  totalMudou: boolean;
  mensagem: string | null;
  orcamento: OrcamentoDTO | null;
  clienteId: number | null;
};

const TEXTOS = { semConexao: "Sem conexão.", falhaGenerica: "Não foi possível sincronizar agora. Tentaremos de novo." };

let emAndamento = false;
const ultimos = new Map<string, ResultadoOperacaoDTO>();

/** Último resultado que o servidor deu a uma operação deste rascunho (usado pelo salvamento online, FR-025). */
export function resultadoDe(idLocal: string): ResultadoOperacaoDTO | undefined {
  return ultimos.get(idLocal);
}

type Trava = <T>(fn: () => Promise<T>) => Promise<T | "ocupado">;

/** Só uma sincronização por vez no aparelho, mesmo com várias abas (FR-023): Web Locks, ou só esta aba se faltar. */
const comTrava: Trava = async (fn) => {
  const locks = typeof navigator !== "undefined" ? (navigator as Navigator & { locks?: LockManager }).locks : undefined;
  if (!locks?.request) return fn();
  return locks.request(NOME_TRAVA, { ifAvailable: true }, async (trava) => (trava ? fn() : ("ocupado" as const)));
};

function montar(op: OperacaoFila) {
  return {
    chave: op.chave,
    tipo: op.tipo,
    idLocal: op.idLocal,
    orcamentoId: op.orcamentoId ?? (op.tipo === "CRIAR_CLIENTE" ? null : (lerRascunho(op.idLocal)?.idServidor ?? null)),
    versaoBase: op.versaoBase,
    editadoEm: op.editadoEm,
    ...(op.valorTotalPrevia ? { valorTotalPrevia: op.valorTotalPrevia } : {}),
    ...(op.clienteIdLocal ? { clienteIdLocal: op.clienteIdLocal } : {}),
    dados: op.dados,
  };
}

function selecionarLote(incluir?: string): OperacaoFila[] {
  const prontas = prontasParaEnvio().filter((o) => o.idLocal === incluir || !emEnvioDireto(o.idLocal));
  // O cliente novo vai antes do orçamento que o usa (FR-026); dentro de cada grupo vale a ordem da fila.
  const ordenadas = [...prontas.filter((o) => o.tipo === "CRIAR_CLIENTE"), ...prontas.filter((o) => o.tipo !== "CRIAR_CLIENTE")];
  return ordenadas.slice(0, TAMANHO_LOTE);
}

/** Os rascunhos que usavam o cliente pendente passam a usar o id oficial, também nas operações ainda na fila. */
function repontarCliente(idLocalCliente: string, oficial: number) {
  for (const r of lerRascunhos()) {
    if (r.clienteIdLocal !== idLocalCliente) continue;
    const { clienteIdLocal: _c, ...resto } = r;
    void _c;
    gravarRascunho({ ...resto, clienteId: oficial });
  }
  for (const op of listarFila()) {
    if (op.clienteIdLocal !== idLocalCliente) continue;
    const { clienteIdLocal: _c, ...resto } = op;
    void _c;
    gravarItem("fila", op.chave, { ...resto, dados: { ...(op.dados as object), clienteId: oficial } });
  }
}

function outrasOperacoesDe(idLocal: string, exceto: string): OperacaoFila[] {
  return listarFila().filter((o) => o.idLocal === idLocal && o.chave !== exceto && o.tipo !== "CRIAR_CLIENTE");
}

function aplicarOrcamentoAplicado(op: OperacaoFila, res: ResultadoOperacaoDTO) {
  const rasc = lerRascunho(op.idLocal);
  removerOperacao(op.chave);
  const outras = outrasOperacoesDe(op.idLocal, op.chave);
  if (rasc && res.orcamento) gravarRascunho(mesclarResposta(rasc, res.orcamento, op.editadoEm, outras.length > 0));
  // As edições seguintes partem da versão que o servidor acabou de gravar.
  for (const o of outras) {
    atualizarOperacao(o.chave, {
      tipo: "EDITAR_ORCAMENTO",
      versaoBase: res.versao ?? o.versaoBase,
      ...(res.orcamentoId !== null ? { orcamentoId: res.orcamentoId } : {}),
    });
  }
  if (res.resultado === "APLICADA_COM_AVISO" && res.mensagem) {
    registrarAviso({ chave: `op-${op.chave}`, idLocal: op.idLocal, orcamentoId: res.orcamentoId, motivo: res.mensagem, copia: null });
  }
}

function descartarPorConflito(op: OperacaoFila, res: ResultadoOperacaoDTO) {
  const rasc = lerRascunho(op.idLocal);
  removerOperacao(op.chave);
  for (const o of outrasOperacoesDe(op.idLocal, op.chave)) removerOperacao(o.chave);
  registrarAviso({ chave: `op-${op.chave}`, idLocal: op.idLocal, orcamentoId: res.orcamentoId ?? op.orcamentoId ?? null, motivo: res.mensagem ?? "Este orçamento foi alterado em outro aparelho.", copia: rasc });
  if (rasc && res.orcamento) gravarRascunho({ ...doServidor(res.orcamento), idLocal: rasc.idLocal });
}

async function rejeitadoPorNaoSerRascunho(op: OperacaoFila, res: ResultadoOperacaoDTO) {
  const rasc = lerRascunho(op.idLocal);
  removerOperacao(op.chave);
  for (const o of outrasOperacoesDe(op.idLocal, op.chave)) removerOperacao(o.chave);
  registrarAviso({ chave: `op-${op.chave}`, idLocal: op.idLocal, orcamentoId: op.orcamentoId ?? rasc?.idServidor ?? null, motivo: res.mensagem ?? MSG_NAO_RASCUNHO, copia: rasc });
  if (!rasc) return;
  // A cópia do aparelho fica como descartada e o orçamento passa a refletir o servidor; sem conexão, fica só para leitura.
  gravarRascunho({ ...rasc, status: "ENVIADO", sincronizado: true });
  const id = op.orcamentoId ?? rasc.idServidor;
  if (id === undefined || !navigator.onLine) return;
  const r = await buscarOrcamento(id);
  if (r.ok && r.dados) gravarRascunho({ ...doServidor(r.dados), idLocal: rasc.idLocal });
}

async function aplicarResultado(op: OperacaoFila, res: ResultadoOperacaoDTO) {
  if (op.tipo !== "CRIAR_CLIENTE") ultimos.set(op.idLocal, res);
  if (op.tipo === "CRIAR_CLIENTE") {
    if (res.resultado === "REJEITADA" || res.clienteId === null) {
      marcarComErro(op.chave, res.mensagem ?? "Não foi possível cadastrar o cliente.");
      return;
    }
    confirmarClienteCriado(op.idLocal, res.clienteId);
    removerOperacao(op.chave);
    repontarCliente(op.idLocal, res.clienteId);
    return;
  }
  switch (res.resultado) {
    case "APLICADA":
    case "APLICADA_COM_AVISO":
      return aplicarOrcamentoAplicado(op, res);
    case "DESCARTADA_POR_CONFLITO":
      return descartarPorConflito(op, res);
    case "REJEITADA":
      if (op.tipo === "EDITAR_ORCAMENTO" && res.mensagem === MSG_NAO_RASCUNHO) return rejeitadoPorNaoSerRascunho(op, res);
      marcarComErro(op.chave, res.mensagem ?? "Não foi possível sincronizar este orçamento.");
  }
}

async function enviarLote(ops: OperacaoFila[]): Promise<ResultadoCiclo> {
  const chaves = ops.map((o) => o.chave);
  marcarEnviando(chaves);
  const controle = new AbortController();
  const limite = setTimeout(() => controle.abort(), TEMPO_LIMITE_MS);
  const r = await executarRecurso<ResultadoOperacaoDTO[]>(
    "/api/sincronizacao",
    "/operacoes",
    { method: "POST", body: JSON.stringify({ dispositivoId: dispositivoId(), operacoes: ops.map(montar) }), signal: controle.signal },
    TEXTOS,
  ).finally(() => clearTimeout(limite));

  if (r.ok) {
    marcarTrafego(true);
    const porChave = new Map((r.dados ?? []).map((x) => [x.chave, x]));
    for (const op of ops) {
      const res = porChave.get(op.chave);
      if (res) await aplicarResultado(op, res);
      else registrarFalha([op.chave]);
    }
    return "ok";
  }
  if (r.tipo === "sessao") {
    for (const c of chaves) if (lerOperacao(c)) atualizarOperacao(c, { situacao: "PENDENTE" });
    return "sessao";
  }
  if (r.tipo === "rede") {
    marcarTrafego(false);
    registrarFalha(chaves);
    return "semConexao";
  }
  if (r.tipo === "erro") {
    registrarFalha(chaves);
    return "falha";
  }
  // Erro de validação (4xx): fica Com erro, avisa e mantém os dados (FR-016).
  for (const c of chaves) marcarComErro(c, r.mensagem || TEXTOS.falhaGenerica);
  return "falha";
}

async function ciclo(incluir?: string): Promise<ResultadoCiclo> {
  recuperarEnviando();
  reconciliarFila(lerRascunhos());
  const temFila = prontasParaEnvio().length > 0;
  if (temFila) definirAndamento("sincronizando");
  let resultado: ResultadoCiclo = "ok";
  for (let volta = 0; volta < 100; volta++) {
    const lote = selecionarLote(incluir);
    if (lote.length === 0) break;
    resultado = await enviarLote(lote);
    if (resultado !== "ok") break;
  }
  if (resultado === "ok") {
    // Primeiro uso no aparelho: a base local ainda está incompleta (HU-22, caso de borda).
    if (!ultimaSincronizacao()) definirAndamento("preparando");
    const b = await baixarBase();
    if (b.estado === "sessao") resultado = "sessao";
    else if (b.estado === "rede") {
      marcarTrafego(false);
      resultado = "semConexao";
    } else if (b.estado === "erro") resultado = "falha";
    else marcarTrafego(true);
  }
  if (resultado === "ok" && temFila) definirAndamento("concluido");
  else definirAndamento("ocioso");
  return resultado;
}

/**
 * Envia a fila ao servidor em lotes de até 50, aplica os resultados e baixa de novo a base (FR-009, FR-010, FR-022).
 * Só uma sincronização roda por vez (FR-023). Sem sessão ou sem rede, nada é enviado.
 */
export async function sincronizarAgora(opcoes: { incluir?: string } = {}): Promise<ResultadoCiclo> {
  if (!obterToken()) return "sessao";
  if (typeof navigator !== "undefined" && !navigator.onLine) return "semConexao";
  if (emAndamento) return "ocupado";
  emAndamento = true;
  try {
    return await comTrava(() => ciclo(opcoes.incluir));
  } finally {
    emAndamento = false;
  }
}

export function haPendenciasNaFila(): boolean {
  return quantidadeNaFila() > 0;
}

/** Itens ainda pendentes ou com erro: o que impede dizer "Tudo sincronizado." ao sair. */
export function totalPendente(): number {
  const rascunhos = lerRascunhos().filter((r) => !r.sincronizado).length;
  const clientes = (lerItem<{ clientes: { pendente?: boolean }[] }>("clientes", "lista")?.clientes ?? []).filter((c) => c.pendente).length;
  return Math.max(quantidadeNaFila(), rascunhos + clientes);
}

let acionada = false;
let temporizador: ReturnType<typeof setInterval> | undefined;

/**
 * Gatilhos da sincronização (FR-009): ao abrir, quando a conexão volta, quando o app volta a ficar visível e a cada
 * 30 segundos enquanto houver fila ou sem tráfego. Chamar uma vez com a sessão aberta.
 */
export function iniciarSincronizacaoAutomatica(): () => void {
  if (acionada) return () => {};
  acionada = true;
  const disparar = () => void sincronizarAgora();
  const aoVoltar = () => disparar();
  const aoVisivel = () => {
    if (document.visibilityState === "visible") disparar();
  };
  window.addEventListener("online", aoVoltar);
  document.addEventListener("visibilitychange", aoVisivel);
  temporizador = setInterval(() => {
    const espera = proximaEspera();
    if (quantidadeNaFila() > 0 || estadoConexao().semTrafego || espera !== null || !ultimaSincronizacao()) disparar();
  }, INTERVALO_MS);
  disparar();
  return () => {
    acionada = false;
    window.removeEventListener("online", aoVoltar);
    document.removeEventListener("visibilitychange", aoVisivel);
    clearInterval(temporizador);
  };
}

/** Uso em testes. */
export function reiniciarSincronizacaoParaTeste() {
  emAndamento = false;
  ultimos.clear();
  acionada = false;
  clearInterval(temporizador);
}

