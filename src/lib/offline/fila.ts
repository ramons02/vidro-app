import { gravarItem, lerItem, listarItens, novoUuid, removerItem } from "./db";

/** Tipos de operação aceitos pela API de sincronização (HU-22, contrato). */
export type TipoOperacao = "CRIAR_CLIENTE" | "CRIAR_ORCAMENTO" | "EDITAR_ORCAMENTO";
export type SituacaoOperacao = "PENDENTE" | "ENVIANDO" | "COM_ERRO";

/** Alteração feita no aparelho que ainda não foi aplicada no servidor (FR-008). */
export type OperacaoFila = {
  /** UUID que torna o envio idempotente (FR-010). */
  chave: string;
  tipo: TipoOperacao;
  /** Identificador local do rascunho ou do cliente a que a operação se refere. */
  idLocal: string;
  /** Orçamento já conhecido no servidor, nas edições. */
  orcamentoId?: number;
  /** Cliente criado nesta fila que o rascunho usa: o servidor troca pelo id oficial. */
  clienteIdLocal?: string;
  dados: unknown;
  editadoEm: string;
  /** Versão do orçamento no servidor em que a edição foi feita. */
  versaoBase: number | null;
  /** Total calculado no aparelho, para avisar se o servidor recalcular diferente (FR-019). */
  valorTotalPrevia?: string;
  tentativas: number;
  /** Já saiu para o servidor ao menos uma vez: pode ter sido aplicada, então não recebe mais fusão de edições. */
  enviada?: boolean;
  /** Instante (ISO) antes do qual a operação não é reenviada; ausente quando pode ir agora. */
  proximaTentativa?: string;
  situacao: SituacaoOperacao;
  mensagem?: string;
  /** Ordem de entrada, para desempatar horários iguais. */
  ordem: number;
};

/** Espera crescente entre tentativas: 30 s, 1 min, 2 min, 4 min e no máximo 5 min (FR-016). */
export function esperaDaTentativa(tentativas: number): number {
  return Math.min(30_000 * 2 ** Math.max(tentativas - 1, 0), 300_000);
}

function proximaOrdem(): number {
  const n = (lerItem<number>("meta", "ordemFila") ?? 0) + 1;
  gravarItem("meta", "ordemFila", n);
  return n;
}

export function listarFila(): OperacaoFila[] {
  return listarItens<OperacaoFila>("fila").sort((a, b) => {
    const t = a.editadoEm.localeCompare(b.editadoEm);
    return t !== 0 ? t : a.ordem - b.ordem;
  });
}

export function lerOperacao(chave: string): OperacaoFila | null {
  return lerItem<OperacaoFila>("fila", chave);
}

export function operacoesDe(idLocal: string): OperacaoFila[] {
  return listarFila().filter((o) => o.idLocal === idLocal);
}

type Entrada = Pick<OperacaoFila, "tipo" | "idLocal" | "dados" | "editadoEm" | "versaoBase"> &
  Partial<Pick<OperacaoFila, "orcamentoId" | "clienteIdLocal" | "valorTotalPrevia">>;

/**
 * Entra na fila. Várias edições do mesmo rascunho ainda não enviadas viram uma só (FR-008): a operação pendente
 * mantém a chave e a versão-base e recebe os dados e o horário da última edição.
 */
export function enfileirar(e: Entrada): OperacaoFila {
  if (e.tipo !== "CRIAR_CLIENTE") {
    const existente = listarFila().find((o) => o.idLocal === e.idLocal && o.tipo !== "CRIAR_CLIENTE" && o.situacao !== "ENVIANDO" && !o.enviada);
    if (existente) {
      const fundida: OperacaoFila = {
        ...existente,
        dados: e.dados,
        editadoEm: e.editadoEm,
        ...(e.orcamentoId !== undefined ? { orcamentoId: e.orcamentoId } : {}),
        ...(e.clienteIdLocal !== undefined ? { clienteIdLocal: e.clienteIdLocal } : {}),
        ...(e.valorTotalPrevia !== undefined ? { valorTotalPrevia: e.valorTotalPrevia } : {}),
        situacao: "PENDENTE",
        tentativas: existente.situacao === "COM_ERRO" ? 0 : existente.tentativas,
      };
      delete fundida.mensagem;
      if (e.clienteIdLocal === undefined) delete fundida.clienteIdLocal;
      if (existente.situacao === "COM_ERRO") delete fundida.proximaTentativa;
      gravarItem("fila", fundida.chave, fundida);
      return fundida;
    }
  } else {
    const existente = listarFila().find((o) => o.tipo === "CRIAR_CLIENTE" && o.idLocal === e.idLocal);
    if (existente) return existente;
  }
  const op: OperacaoFila = {
    chave: novoUuid(),
    tipo: e.tipo,
    idLocal: e.idLocal,
    dados: e.dados,
    editadoEm: e.editadoEm,
    versaoBase: e.versaoBase,
    ...(e.orcamentoId !== undefined ? { orcamentoId: e.orcamentoId } : {}),
    ...(e.clienteIdLocal !== undefined ? { clienteIdLocal: e.clienteIdLocal } : {}),
    ...(e.valorTotalPrevia !== undefined ? { valorTotalPrevia: e.valorTotalPrevia } : {}),
    tentativas: 0,
    situacao: "PENDENTE",
    ordem: proximaOrdem(),
  };
  gravarItem("fila", op.chave, op);
  return op;
}

export function removerOperacao(chave: string) {
  removerItem("fila", chave);
}

export function atualizarOperacao(chave: string, parcial: Partial<OperacaoFila>) {
  const atual = lerOperacao(chave);
  if (atual) gravarItem("fila", chave, { ...atual, ...parcial });
}

export function marcarEnviando(chaves: string[]) {
  for (const c of chaves) atualizarOperacao(c, { situacao: "ENVIANDO", enviada: true });
}

/** Falha de rede ou erro 5xx: volta a pendente, com mais uma tentativa e espera crescente (FR-016). */
export function registrarFalha(chaves: string[], agora = Date.now()) {
  for (const c of chaves) {
    const o = lerOperacao(c);
    if (!o) continue;
    const tentativas = o.tentativas + 1;
    atualizarOperacao(c, {
      situacao: "PENDENTE",
      tentativas,
      proximaTentativa: new Date(agora + esperaDaTentativa(tentativas)).toISOString(),
    });
  }
}

/** Erro de validação (4xx): fica "Com erro", avisa e mantém os dados (FR-016). */
export function marcarComErro(chave: string, mensagem: string) {
  const o = lerOperacao(chave);
  if (!o) return;
  const { proximaTentativa: _p, ...resto } = o;
  void _p;
  gravarItem("fila", chave, { ...resto, situacao: "COM_ERRO", mensagem });
}

/** Operações que podem ir agora: pendentes cuja espera já passou. */
export function prontasParaEnvio(agora = Date.now()): OperacaoFila[] {
  return listarFila().filter(
    (o) => o.situacao === "PENDENTE" && (!o.proximaTentativa || new Date(o.proximaTentativa).getTime() <= agora),
  );
}

/** Instante da próxima operação que está esperando, para o temporizador. */
export function proximaEspera(): number | null {
  const datas = listarFila()
    .filter((o) => o.situacao === "PENDENTE" && o.proximaTentativa)
    .map((o) => new Date(o.proximaTentativa as string).getTime());
  return datas.length ? Math.min(...datas) : null;
}

export function quantidadeNaFila(): number {
  return listarFila().length;
}

/** Operação que ficou ENVIANDO por uma aba ou sessão que terminou no meio do envio volta a pendente. */
export function recuperarEnviando() {
  for (const o of listarFila()) if (o.situacao === "ENVIANDO") atualizarOperacao(o.chave, { situacao: "PENDENTE" });
}
