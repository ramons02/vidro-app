import type { FormaPagamento } from "./pagamento";

export type StatusOrcamento = "RASCUNHO" | "ENVIADO" | "APROVADO" | "RECUSADO";

export type TipoItem = "VIDRO" | "ESQUADRIA";

/** Escolhas da esquadria de alumínio (HU-12). Trespasse, desconto, preço e cortes vêm sempre do cadastro. */
export type EsquadriaLocal = { tipologiaId: number | null; linhaId: number | null; corId: number | null };

/**
 * Item de vidro ou de esquadria como o aparelho guarda: os campos de medida ficam como o usuário digitou (pt-BR).
 * Na esquadria, `materialId` é o vidro e `esquadria` traz tipologia, linha e cor; em vidro, `esquadria` não existe.
 */
export type ItemLocal = {
  idLocal: string;
  /** Identificador do item no servidor, depois da primeira sincronização. */
  idServidor?: number;
  tipo: TipoItem;
  esquadria?: EsquadriaLocal;
  materialId: number | null;
  larguraCm: string;
  alturaCm: string;
  quantidade: string;
  /**
   * Escolhas do item de vidro (HU-36). `produto` ausente: item antigo, aceito sem produto; nulo: item novo a completar.
   * Na esquadria, produto e folhas só filtram a tipologia.
   */
  produto?: string | null;
  modeloPeca?: string | null;
  folhas?: number | null;
  corFerragem?: string | null;
  /** Item antigo que ganhou produto agora: a escolha ainda pode ser desfeita. */
  produtoOpcional?: boolean;
};

export type CorteDTO = {
  ordem: number;
  peca: string;
  perfil: string;
  quantidade: number;
  medidaCm: string;
  anguloGraus: number;
};

/** Bloco da esquadria devolvido pela API, com o que foi congelado no item. */
export type EsquadriaDTO = {
  tipologiaId: number;
  tipologiaNome: string;
  linhaId: number;
  linhaNome: string;
  corId: number;
  corNome: string;
  numFolhas: number;
  marcoMeiaEsquadria: boolean;
  precoMetro: string;
  trespasseCm: string;
  descontoAlturaCm: string;
  perfilTotalM: string;
  valorPerfil: string;
  cortes: CorteDTO[];
};

/** Item do orçamento devolvido pela API. Decimais são texto com ponto. */
export type ItemDTO = {
  id: number;
  posicao: number;
  tipo: TipoItem;
  materialId: number;
  vidroNome: string;
  vidroPrecoM2: string;
  larguraCm: string;
  alturaCm: string;
  quantidade: number;
  areaM2: string;
  valorVidro: string;
  valorItem: string;
  /** Presente só no item de esquadria. */
  esquadria?: EsquadriaDTO | null;
  /** Nulos em item sem produto; ausentes em respostas de versões anteriores da API. */
  produto?: string | null;
  modeloPeca?: string | null;
  folhas?: number | null;
  corFerragem?: string | null;
};

export type OrcamentoDTO = {
  id: number;
  idLocal: string;
  numero: number;
  numeroFormatado: string;
  clienteId: number;
  clienteNome: string;
  descricao: string;
  status: StatusOrcamento;
  percentualInstalacao: string;
  validadeDias: number;
  areaTotalM2: string;
  valorItens: string;
  valorInstalacao: string;
  valorTotal: string;
  /** Desconto em R$ (HU-30). Ausente em respostas de versões anteriores da API: vale "0.00". */
  desconto?: string;
  formaPagamento?: FormaPagamento | null;
  /** Só em orçamento aprovado. */
  dataConclusao?: string | null;
  /** Pedido de nota fiscal (HU-29). Ausente em respostas de versões anteriores da API: vale falso. */
  solicitarNf?: boolean;
  versao: number;
  atualizadoEm: string;
  congeladoEm: string | null;
  itens: ItemDTO[];
};

/**
 * Rascunho guardado no aparelho, com o identificador local que torna o envio idempotente.
 * Não guarda token nem senha. A fila de envio completa é da HU-22.
 */
export type OrcamentoLocal = {
  idLocal: string;
  idServidor?: number;
  versao?: number;
  numeroFormatado?: string;
  status: StatusOrcamento;
  clienteId: number | null;
  /** Cliente cadastrado sem conexão e ainda não enviado: o `clienteId` é o temporário (negativo) dele (HU-22, FR-026). */
  clienteIdLocal?: string;
  clienteNome: string;
  descricao: string;
  /** Texto do campo, por exemplo "15". */
  percentualInstalacao: string;
  validadeDias: string;
  /** Desconto em reais como digitado (HU-30); vazio vale zero. */
  desconto?: string;
  formaPagamento?: FormaPagamento | null;
  /** Pedido de nota fiscal (HU-29); sem valor vale falso até um cliente ser escolhido. */
  solicitarNf?: boolean;
  itens: ItemLocal[];
  /** Falso enquanto houver alteração que o servidor ainda não confirmou. */
  sincronizado: boolean;
  ultimaAlteracao: string;
  /** Total calculado no aparelho na última edição, para avisar se o servidor recalcular diferente (FR-019). */
  valorTotalPrevia?: string;
  /** Última resposta do servidor: seus valores prevalecem enquanto não houver alteração local. */
  servidor?: OrcamentoDTO;
};

/** Linha da lista de orçamentos devolvida pela API (HU-15). O valor é texto com ponto. */
export type ResumoOrcamento = {
  id: number | null;
  idLocal: string;
  numero: number | null;
  numeroFormatado: string | null;
  clienteNome: string;
  descricao: string;
  valorTotal: string | null;
  status: StatusOrcamento;
  enviadoEm: string | null;
  decididoEm: string | null;
  assinado: boolean;
  atualizadoEm: string;
  /** Verdadeiro só nos rascunhos criados offline que ainda não chegaram ao servidor. */
  local?: boolean;
};

export type PaginaResumos = { itens: ResumoOrcamento[]; pagina: number; tamanho: number; total: number };
