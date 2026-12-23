import type { StatusOrcamento } from "@/lib/orcamentos/tipos";

/** Folha da proposta como a API devolve: o mesmo conteúdo do PDF, sem dados de contato do cliente. */
export type PropostaDTO = {
  numeroFormatado: string;
  status: StatusOrcamento;
  emitidaEm: string;
  validade: { dias: number; validoAte: string | null; texto: string };
  cliente: { nome: string };
  descricao: string;
  itens: { posicao: number; descricao: string; detalhe: string; valor: string }[];
  valorItens: string;
  instalacao: { percentual: string; valor: string };
  valorTotal: string;
  assinatura?: unknown;
};

/** Resultado do envio. O link público e a URL do WhatsApp trazem o token: nunca vão para log nem armazenamento. */
export type EnvioDTO = {
  status: StatusOrcamento;
  enviadoEm: string;
  validoAte: string;
  linkPublico: string;
  mensagem: string;
  urlWhatsapp: string;
};

export type ItemProposta = { posicao: number; descricao: string; detalhe: string; valor: string };

/** O que a folha mostra, vindo da API ou montado no aparelho a partir do rascunho. */
export type PropostaView = {
  /** Nulo enquanto o servidor não numerou o orçamento. */
  numeroFormatado: string | null;
  status: StatusOrcamento;
  validadeTexto: string;
  clienteNome: string;
  descricao: string;
  itens: ItemProposta[];
  valorItens: string;
  percentualInstalacao: string;
  valorInstalacao: string;
  valorTotal: string;
};

export function deApi(d: PropostaDTO): PropostaView {
  return {
    numeroFormatado: d.numeroFormatado,
    status: d.status,
    validadeTexto: d.validade.texto,
    clienteNome: d.cliente.nome,
    descricao: d.descricao,
    itens: d.itens.map((i) => ({ posicao: i.posicao, descricao: i.descricao, detalhe: i.detalhe, valor: i.valor })),
    valorItens: d.valorItens,
    percentualInstalacao: d.instalacao.percentual,
    valorInstalacao: d.instalacao.valor,
    valorTotal: d.valorTotal,
  };
}

export const MSG_PROPOSTA = {
  semConexaoRascunho: "O envio exige conexão. O orçamento continua como Rascunho.",
  semConexao: "O envio exige conexão.",
  semConexaoPdf: "Gerar o PDF exige conexão.",
  sincronizar: "Sincronize o orçamento antes de enviar.",
  sincronizarPdf: "Sincronize o orçamento antes de gerar o PDF.",
  falha: "Não foi possível gerar a proposta. Tente novamente.",
  rascunho: "Rascunho: valores sujeitos a alteração",
  slogan: "Tudo em vidros em um só lugar",
  dadosLocais: "Mostrando os dados guardados neste aparelho.",
  naoEncontrado: "Orçamento não encontrado neste aparelho.",
  recusado: "Orçamento recusado: só visualização e PDF.",
} as const;

/** "2027-01-07" vira "07/01/2027". */
export function dataBr(iso: string): string {
  const [a, m, d] = iso.split("-");
  return `${d}/${m}/${a}`;
}
