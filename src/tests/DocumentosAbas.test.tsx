import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ContratoPapel from "@/components/documentos/ContratoPapel";
import Documentos from "@/components/documentos/Documentos";
import ReciboPapel from "@/components/documentos/ReciboPapel";
import * as sessao from "@/lib/auth/sessao";
import { servidorFalso } from "./orcamento/apoio";
import { CONTRATO, RECIBO, resumoRecibos, rotasDocumentos } from "./documentosApoio";

beforeEach(() => vi.spyOn(sessao, "obterToken").mockReturnValue("jwt"));
afterEach(() => vi.restoreAllMocks());

const contratoTexto = { ...CONTRATO, valorTotal: "4600.00", valorEntrada: "2300.00", valorRestante: "2300.00", entradaPercentual: "50", whatsappCliente: "5531999990000" };

describe("papéis do documento (CA-1, CA-2)", () => {
  it("o contrato mostra contratada, contratante, objeto, valor, prazo e garantia", () => {
    render(<ContratoPapel contrato={contratoTexto} />);
    expect(screen.getByText("Contrato de prestação de serviços")).toBeInTheDocument();
    expect(screen.getByText(/Arte Vidros/)).toBeInTheDocument();
    expect(screen.getByText(/Cliente Exemplo/)).toBeInTheDocument();
    expect(screen.getByText(/1\. Objeto: janela de 4 folhas\./)).toBeInTheDocument();
    expect(screen.getAllByText(/R\$ 4\.600,00/).length).toBeGreaterThan(0);
    expect(screen.getByText(/15 dias úteis/)).toBeInTheDocument();
    expect(screen.getByText(/12 meses/)).toBeInTheDocument();
    expect(screen.getByText(/23\/12\/2026/)).toBeInTheDocument();
  });

  it("o recibo mostra o cliente, o valor, a referência e o orçamento", () => {
    render(<ReciboPapel recibo={{ ...RECIBO, valor: "2300.00", whatsappCliente: null }} />);
    expect(screen.getByText(/Recibo nº 1/)).toBeInTheDocument();
    expect(screen.getByText("Cliente Exemplo")).toBeInTheDocument();
    expect(screen.getByText("R$ 2.300,00")).toBeInTheDocument();
    expect(screen.getByText(/Entrada de 50%/)).toBeInTheDocument();
    expect(screen.getByText(/orçamento nº 0144/)).toBeInTheDocument();
  });
});

describe("tela Contratos e recibos", () => {
  it("com o orçamento escolhido mostra o contrato vigente e troca para a aba Recibo", async () => {
    servidorFalso({ rotas: rotasDocumentos([], { contrato: CONTRATO, recibos: resumoRecibos([RECIBO], { somaRecibos: 2300, saldoSemRecibo: 2300, valorSugerido: 2300 }) }) });
    render(<Documentos orcamentoInicial={144} />);
    expect(await screen.findByText(/1\. Objeto: janela de 4 folhas\./)).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Contrato" })).toHaveAttribute("aria-selected", "true");
    await userEvent.click(screen.getByRole("tab", { name: "Recibo" }));
    expect(await screen.findByText(/Recibo nº 1/)).toBeInTheDocument();
    expect(screen.queryByText(/1\. Objeto/)).not.toBeInTheDocument();
    expect(within(screen.getByRole("listitem", { name: /Recibo nº 1/ })).getByText("R$ 2.300,00")).toBeInTheDocument();
  });

  it("sem contrato mostra o formulário com os padrões do modelo e gera com os valores informados (FR-003)", async () => {
    let enviado: unknown;
    servidorFalso({
      rotas: rotasDocumentos([
        { metodo: "POST", caminho: /api\/contratos$/, responder: (c) => ((enviado = c), { status: 201, corpo: { mensagem: "Contrato gerado.", dados: CONTRATO } }) },
      ]),
    });
    render(<Documentos orcamentoInicial={144} />);
    expect(await screen.findByLabelText("Entrada (%)")).toHaveValue("50");
    expect(screen.getByLabelText("Prazo (dias úteis)")).toHaveValue("15");
    expect(screen.getByLabelText("Garantia (meses)")).toHaveValue("12");
    await userEvent.clear(screen.getByLabelText("Entrada (%)"));
    await userEvent.type(screen.getByLabelText("Entrada (%)"), "30");
    await userEvent.type(screen.getByLabelText("Complemento da contratante (opcional)"), "Rua A, 10");
    await userEvent.click(screen.getByRole("button", { name: "Gerar contrato" }));
    expect(await screen.findByText(/1\. Objeto: janela de 4 folhas\./)).toBeInTheDocument();
    expect(enviado).toEqual({ orcamentoId: 144, entradaPercentual: 30, prazoDiasUteis: 15, garantiaMeses: 12, contratanteComplemento: "Rua A, 10" });
    expect(screen.getByText("Contrato gerado.")).toBeInTheDocument();
  });

  it("recusa entrada, prazo e garantia fora da faixa antes de enviar", async () => {
    const s = servidorFalso({ rotas: rotasDocumentos() });
    render(<Documentos orcamentoInicial={144} />);
    await userEvent.clear(await screen.findByLabelText("Entrada (%)"));
    await userEvent.type(screen.getByLabelText("Entrada (%)"), "101");
    await userEvent.clear(screen.getByLabelText("Prazo (dias úteis)"));
    await userEvent.type(screen.getByLabelText("Prazo (dias úteis)"), "0");
    await userEvent.clear(screen.getByLabelText("Garantia (meses)"));
    await userEvent.type(screen.getByLabelText("Garantia (meses)"), "121");
    await userEvent.click(screen.getByRole("button", { name: "Gerar contrato" }));
    expect(screen.getByText("A entrada deve ficar entre 0 e 100.")).toBeInTheDocument();
    expect(screen.getByText("O prazo deve ficar entre 1 e 365 dias úteis.")).toBeInTheDocument();
    expect(screen.getByText("A garantia deve ficar entre 0 e 120 meses.")).toBeInTheDocument();
    expect(s.pedidos.filter((p) => p.metodo === "POST")).toHaveLength(0);
  });

  it("orçamento não aprovado mostra a mensagem da API", async () => {
    servidorFalso({
      rotas: rotasDocumentos([
        { metodo: "POST", caminho: /api\/contratos$/, responder: () => ({ status: 422, corpo: { mensagem: "Contrato e recibo só podem ser gerados para orçamento aprovado." } }) },
      ]),
    });
    render(<Documentos orcamentoInicial={144} />);
    await userEvent.click(await screen.findByRole("button", { name: "Gerar contrato" }));
    expect(await screen.findByText("Contrato e recibo só podem ser gerados para orçamento aprovado.")).toBeInTheDocument();
  });

  it("gerar de novo exige reabrir o formulário e substitui o contrato", async () => {
    servidorFalso({ rotas: rotasDocumentos([], { contrato: CONTRATO }) });
    render(<Documentos orcamentoInicial={144} />);
    await screen.findByText(/1\. Objeto/);
    expect(screen.queryByLabelText("Entrada (%)")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Gerar novamente" }));
    expect(screen.getByLabelText("Entrada (%)")).toBeInTheDocument();
    expect(screen.getByText(/substitui o contrato anterior/)).toBeInTheDocument();
  });

  it("aba Recibo: valor sugerido, soma acima do orçamento e cancelar", async () => {
    let enviado: unknown;
    let alternado = 0;
    servidorFalso({
      rotas: rotasDocumentos(
        [
          { metodo: "POST", caminho: /api\/recibos$/, responder: (c) => ((enviado = c), { status: 422, corpo: { mensagem: "A soma dos recibos não pode passar do valor do orçamento." } }) },
          { metodo: "PATCH", caminho: /recibos\/9\/toggle-status$/, responder: () => (alternado++, { status: 200, corpo: { mensagem: "ok" } }) },
        ],
        { contrato: CONTRATO, recibos: resumoRecibos([RECIBO], { somaRecibos: 2300, saldoSemRecibo: 2300, valorSugerido: 2300 }) },
      ),
    });
    render(<Documentos orcamentoInicial={144} />);
    await userEvent.click(await screen.findByRole("tab", { name: "Recibo" }));
    expect(await screen.findByLabelText("Valor (R$)")).toHaveValue("2300,00");
    await userEvent.clear(screen.getByLabelText("Valor (R$)"));
    await userEvent.type(screen.getByLabelText("Valor (R$)"), "9000,00");
    await userEvent.click(screen.getByRole("button", { name: "Gerar recibo" }));
    expect(await screen.findByText("A soma dos recibos não pode passar do valor do orçamento.")).toBeInTheDocument();
    expect(enviado).toMatchObject({ orcamentoId: 144, valor: "9000.00" });
    const item = screen.getByRole("listitem", { name: /Recibo nº 1/ });
    await userEvent.click(within(item).getByRole("button", { name: "Cancelar recibo" }));
    expect(alternado).toBe(1);
  });

  it("recibo cancelado aparece como cancelado e pode ser reativado, sem PDF", async () => {
    servidorFalso({ rotas: rotasDocumentos([], { contrato: CONTRATO, recibos: resumoRecibos([{ ...RECIBO, ativo: false }]) }) });
    render(<Documentos orcamentoInicial={144} />);
    await userEvent.click(await screen.findByRole("tab", { name: "Recibo" }));
    const item = await screen.findByRole("listitem", { name: /Recibo nº 1/ });
    expect(within(item).getByText("Cancelado")).toBeInTheDocument();
    expect(within(item).getByRole("button", { name: "Reativar recibo" })).toBeInTheDocument();
    expect(within(item).queryByRole("button", { name: "Gerar PDF" })).not.toBeInTheDocument();
  });

  it("não envia o valor como número de ponto flutuante: 0,10 + 0,20 segue como texto", async () => {
    let enviado: unknown;
    servidorFalso({
      rotas: rotasDocumentos(
        [{ metodo: "POST", caminho: /api\/recibos$/, responder: (c) => ((enviado = c), { status: 201, corpo: { mensagem: "Recibo gerado.", dados: RECIBO } }) }],
        { contrato: CONTRATO },
      ),
    });
    render(<Documentos orcamentoInicial={144} />);
    await userEvent.click(await screen.findByRole("tab", { name: "Recibo" }));
    await userEvent.clear(await screen.findByLabelText("Valor (R$)"));
    await userEvent.type(screen.getByLabelText("Valor (R$)"), "1234,50");
    await userEvent.click(screen.getByRole("button", { name: "Gerar recibo" }));
    await screen.findByText("Recibo gerado.");
    expect(enviado).toMatchObject({ valor: "1234.50", referencia: "Entrada de 50%" });
  });
});

describe("PDF e WhatsApp", () => {
  it("Gerar PDF baixa o arquivo com o token no cabeçalho, sem token no endereço", async () => {
    const s = servidorFalso({ rotas: rotasDocumentos([], { contrato: CONTRATO }) });
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:x");
    const clique = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    render(<Documentos orcamentoInicial={144} />);
    await screen.findByText(/1\. Objeto/);
    await userEvent.click(screen.getByRole("button", { name: "Gerar PDF" }));
    await vi.waitFor(() => expect(clique).toHaveBeenCalled());
    const pedido = s.pedidos.find((p) => /contratos\/5\/pdf$/.test(p.caminho));
    expect(pedido).toBeDefined();
    expect(JSON.stringify(pedido?.cabecalhos)).toContain("Bearer jwt");
    expect(pedido?.caminho).not.toContain("jwt");
  });

  it("cliente sem telefone: baixa o PDF e mostra o aviso", async () => {
    servidorFalso({ rotas: rotasDocumentos([], { contrato: { ...CONTRATO, whatsappCliente: null } }) });
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:x");
    const clique = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    render(<Documentos orcamentoInicial={144} />);
    await screen.findByText(/1\. Objeto/);
    await userEvent.click(screen.getByRole("button", { name: "Enviar por WhatsApp" }));
    expect(await screen.findByText("Cliente sem telefone cadastrado. Anexe o PDF manualmente.")).toBeInTheDocument();
    expect(clique).toHaveBeenCalled();
  });
});
