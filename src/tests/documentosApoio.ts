/** Dados fictícios e rotas falsas da API de contratos e recibos (HU-27). Valores monetários chegam como número JSON, como na API real. */
export const MODELO = {
  id: 1,
  versao: 1,
  titulo: "Contrato de prestação de serviços",
  texto: "1. Objeto: {{objeto}}.\n2. Valor: {{valor}}",
  entradaPercentual: 50,
  prazoDiasUteis: 15,
  garantiaMeses: 12,
  exemplo: true,
  camposPermitidos: ["contratada", "contratante", "objeto", "valor", "entrada", "restante", "entrada_percentual", "prazo_dias_uteis", "garantia_meses", "numero_orcamento", "data"],
};

export const CONTRATO = {
  id: 5,
  orcamentoId: 144,
  numeroOrcamento: "0144",
  contratada: "Arte Vidros",
  contratante: "Cliente Exemplo",
  contratanteComplemento: null,
  titulo: "Contrato de prestação de serviços",
  texto: "1. Objeto: janela de 4 folhas.\n2. Valor: R$ 4.600,00",
  valorTotal: 4600,
  entradaPercentual: 50,
  valorEntrada: 2300,
  valorRestante: 2300,
  prazoDiasUteis: 15,
  garantiaMeses: 12,
  emitidoEm: "2026-12-23",
  whatsappCliente: "5531999990000",
};

export const RECIBO = {
  id: 9,
  numero: 1,
  orcamentoId: 144,
  numeroOrcamento: "0144",
  clienteNome: "Cliente Exemplo",
  valor: 2300,
  referencia: "Entrada de 50%",
  dataRecebimento: "2026-12-23",
  ativo: true,
  whatsappCliente: "5531999990000",
};

export function resumoRecibos(recibos: unknown[] = [], extra: Record<string, unknown> = {}) {
  return { recibos, valorTotal: 4600, somaRecibos: 0, saldoSemRecibo: 4600, valorSugerido: 2300, ...extra };
}

export const APROVADOS = { itens: [{ id: 144, numero: 144, numeroFormatado: "#0144", status: "APROVADO" }], total: 1 };

type Resp = { status: number; corpo: unknown; bruto?: BodyInit; tipo?: string };
type Rota = { metodo: string; caminho: RegExp; responder: (corpo: unknown, url: string) => Resp };

const ok = (dados: unknown, status = 200, mensagem = "ok"): Resp => ({ status, corpo: { mensagem, dados } });

/** Rotas da API de documentos; cada uma pode ser trocada por `sobrepor`. */
export function rotasDocumentos(sobrepor: Rota[] = [], base: { contrato?: unknown; recibos?: unknown } = {}): Rota[] {
  const padrao: Rota[] = [
    { metodo: "GET", caminho: /\/api\/orcamentos$/, responder: () => ok(APROVADOS) },
    { metodo: "GET", caminho: /contratos\/modelo$/, responder: () => ok(MODELO) },
    {
      metodo: "GET",
      caminho: /contratos\/orcamento\/144$/,
      responder: () =>
        base.contrato ? ok(base.contrato) : { status: 404, corpo: { mensagem: "Ainda não há contrato para este orçamento." } },
    },
    { metodo: "GET", caminho: /recibos\/orcamento\/144$/, responder: () => ok(base.recibos ?? resumoRecibos()) },
    { metodo: "GET", caminho: /contratos\/\d+\/pdf$/, responder: () => ({ status: 200, corpo: {}, bruto: "%PDF-1.4", tipo: "application/pdf" }) },
    { metodo: "GET", caminho: /recibos\/\d+\/pdf$/, responder: () => ({ status: 200, corpo: {}, bruto: "%PDF-1.4", tipo: "application/pdf" }) },
  ];
  return [...sobrepor, ...padrao];
}
