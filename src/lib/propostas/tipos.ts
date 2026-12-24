import type { FormaPagamento } from "@/lib/orcamentos/pagamento";
import type { StatusOrcamento } from "@/lib/orcamentos/tipos";

/** Resumo da assinatura que a proposta traz: sem a imagem, que vem de `GET /assinatura`. */
export type ResumoAssinatura = { assinadoEmTexto: string; assinadoPor: string; codigoVerificacao: string };

/** Assinatura registrada, como a API devolve (sem IP, aparelho nem hash do documento). */
export type AssinaturaDTO = ResumoAssinatura & { assinadoEm: string; imagemPng: string };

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
  /** Total já com o desconto (HU-30). */
  valorTotal: string;
  /** Ausentes em propostas de versões anteriores da API. */
  desconto?: string;
  formaPagamento?: FormaPagamento | null;
  assinatura?: ResumoAssinatura | null;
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
  /** Desconto em R$; "0.00" quando não há (HU-30). */
  desconto: string;
  formaPagamento: FormaPagamento | null;
  /** Total já com o desconto. */
  valorTotal: string;
  /** Presente quando a proposta já foi assinada. */
  assinatura?: ResumoAssinatura | null;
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
    desconto: d.desconto ?? "0.00",
    formaPagamento: d.formaPagamento ?? null,
    valorTotal: d.valorTotal,
    assinatura: d.assinatura ?? null,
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
  assinaturaSemConexao: "A assinatura exige conexão.",
  assinaturaRascunho: "Envie a proposta para colher a assinatura.",
  assinaturaSincronizar: "Sincronize o orçamento antes de assinar.",
  assinaturaFalha: "Não foi possível registrar a assinatura. Tente novamente.",
  jaAssinada: "Proposta já assinada.",
  decidirSemConexao: "Aprovar ou recusar exige conexão.",
  assinaturaTexto: "Ao assinar, o cliente confirma que leu e concorda com esta proposta.",
  recusado: "Orçamento recusado: só visualização e PDF.",
} as const;

/** "2027-01-07" vira "07/01/2027". */
export function dataBr(iso: string): string {
  const [a, m, d] = iso.split("-");
  return `${d}/${m}/${a}`;
}
