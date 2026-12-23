export type StatusOrcamento = "RASCUNHO" | "ENVIADO" | "APROVADO" | "RECUSADO";

/** Item de vidro como o aparelho guarda: os campos de medida ficam como o usuário digitou (pt-BR). */
export type ItemLocal = {
  idLocal: string;
  /** Identificador do item no servidor, depois da primeira sincronização. */
  idServidor?: number;
  tipo: "VIDRO";
  materialId: number | null;
  larguraCm: string;
  alturaCm: string;
  quantidade: string;
};

/** Item do orçamento devolvido pela API. Decimais são texto com ponto. */
export type ItemDTO = {
  id: number;
  posicao: number;
  tipo: "VIDRO" | "ESQUADRIA";
  materialId: number;
  vidroNome: string;
  vidroPrecoM2: string;
  larguraCm: string;
  alturaCm: string;
  quantidade: number;
  areaM2: string;
  valorVidro: string;
  valorItem: string;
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
  clienteNome: string;
  descricao: string;
  /** Texto do campo, por exemplo "15". */
  percentualInstalacao: string;
  validadeDias: string;
  itens: ItemLocal[];
  /** Falso enquanto houver alteração que o servidor ainda não confirmou. */
  sincronizado: boolean;
  ultimaAlteracao: string;
  /** Última resposta do servidor: seus valores prevalecem enquanto não houver alteração local. */
  servidor?: OrcamentoDTO;
};
