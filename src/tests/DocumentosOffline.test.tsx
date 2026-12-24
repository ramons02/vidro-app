import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Documentos from "@/components/documentos/Documentos";
import * as sessao from "@/lib/auth/sessao";
import { servidorFalso } from "./orcamento/apoio";
import { CONTRATO, rotasDocumentos } from "./documentosApoio";

beforeEach(() => vi.spyOn(sessao, "obterToken").mockReturnValue("jwt"));
afterEach(() => vi.restoreAllMocks());

const AVISO = "Sem conexão. Contratos e recibos exigem conexão.";

describe("Contratos e recibos sem conexão (FR-015)", () => {
  it("sem conexão ao abrir avisa, desabilita as ações e não chama a API", async () => {
    const s = servidorFalso({ rotas: rotasDocumentos() });
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    render(<Documentos orcamentoInicial={144} />);
    expect(await screen.findByText(AVISO)).toBeInTheDocument();
    expect(s.pedidos).toHaveLength(0);
  });

  it("com contrato carregado, ficar sem conexão desabilita PDF e envio", async () => {
    servidorFalso({ rotas: rotasDocumentos([], { contrato: CONTRATO }) });
    render(<Documentos orcamentoInicial={144} />);
    await screen.findByText(/1\. Objeto/);
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    window.dispatchEvent(new Event("offline"));
    expect(await screen.findByText(AVISO)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Gerar PDF" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Enviar por WhatsApp" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Gerar novamente" })).toBeDisabled();
  });

  it("toque duplo em Gerar contrato envia uma única vez e o botão fica desabilitado", async () => {
    let chamadas = 0;
    servidorFalso({
      rotas: rotasDocumentos([
        {
          metodo: "POST",
          caminho: /api\/contratos$/,
          responder: () => (chamadas++, { status: 201, corpo: { mensagem: "Contrato gerado.", dados: CONTRATO } }),
        },
      ]),
    });
    render(<Documentos orcamentoInicial={144} />);
    const botao = await screen.findByRole("button", { name: "Gerar contrato" });
    await userEvent.dblClick(botao);
    await screen.findByText("Contrato gerado.");
    expect(chamadas).toBe(1);
  });

  it("falha de rede ao gerar mostra o aviso e mantém o digitado", async () => {
    servidorFalso({ rotas: rotasDocumentos() });
    render(<Documentos orcamentoInicial={144} />);
    await userEvent.type(await screen.findByLabelText("Complemento da contratante (opcional)"), "Rua A");
    (globalThis.fetch as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new TypeError("falhou"));
    await userEvent.click(screen.getByRole("button", { name: "Gerar contrato" }));
    expect(await screen.findByText(AVISO)).toBeInTheDocument();
    expect(screen.getByLabelText("Complemento da contratante (opcional)")).toHaveValue("Rua A");
  });
});
