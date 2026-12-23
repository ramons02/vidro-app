import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Proposta from "@/components/proposta/Proposta";
import * as sessao from "@/lib/auth/sessao";
import { servidorFalso } from "../orcamento/apoio";
import { janelaFalsa, ROTA_PDF, ROTAS_PROPOSTA, semearSincronizado } from "./apoio";

vi.mock("next/link", () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

beforeEach(() => {
  vi.spyOn(sessao, "obterToken").mockReturnValue("jwt");
  Object.assign(URL, { createObjectURL: vi.fn(() => "blob:http://localhost/pdf-1"), revokeObjectURL: vi.fn() });
});
afterEach(() => vi.restoreAllMocks());

describe("Gerar PDF (CA-2, FR-002)", () => {
  it("busca o PDF autenticado e abre o arquivo, sem token na URL", async () => {
    const o = semearSincronizado();
    const { pedidos } = servidorFalso({ rotas: [...ROTAS_PROPOSTA(), ROTA_PDF] });
    const { abrir } = janelaFalsa();
    render(<Proposta referencia={o.idLocal} />);
    await screen.findByText("Proposta comercial #0148");
    await userEvent.click(screen.getByRole("button", { name: "Gerar PDF" }));
    await waitFor(() => expect(abrir).toHaveBeenCalled());
    const pedido = pedidos.find((p) => p.caminho.endsWith("/proposta.pdf"))!;
    expect(JSON.stringify(pedido.cabecalhos)).toContain("Bearer jwt");
    for (const chamada of abrir.mock.calls) expect(String(chamada[0] ?? "")).not.toMatch(/jwt|token/i);
    expect(URL.createObjectURL).toHaveBeenCalled();
  });

  it("falha ao gerar mostra a mensagem do contrato e nada muda", async () => {
    const o = semearSincronizado();
    servidorFalso({
      rotas: [...ROTAS_PROPOSTA(), { metodo: "GET", caminho: /proposta\.pdf$/, responder: () => ({ status: 500, corpo: { mensagem: "x" } }) }],
    });
    janelaFalsa();
    render(<Proposta referencia={o.idLocal} />);
    await screen.findByText("Proposta comercial #0148");
    await userEvent.click(screen.getByRole("button", { name: "Gerar PDF" }));
    expect(await screen.findByText("Não foi possível gerar a proposta. Tente novamente.")).toBeInTheDocument();
  });

  it("sem conexão avisa que gerar o PDF exige conexão e não chama a API", async () => {
    const o = semearSincronizado();
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const { spy } = servidorFalso();
    render(<Proposta referencia={o.idLocal} />);
    await screen.findByText("Proposta comercial #0148");
    await userEvent.click(screen.getByRole("button", { name: "Gerar PDF" }));
    expect(screen.getByText("Gerar o PDF exige conexão.")).toBeInTheDocument();
    expect(spy).not.toHaveBeenCalled();
  });

  it("orçamento ainda não sincronizado pede para sincronizar antes", async () => {
    const o = semearSincronizado("RASCUNHO", { sincronizado: false, idServidor: undefined, servidor: undefined, numeroFormatado: undefined });
    servidorFalso();
    render(<Proposta referencia={o.idLocal} />);
    await screen.findByText("Proposta comercial Sem número");
    await userEvent.click(screen.getByRole("button", { name: "Gerar PDF" }));
    expect(screen.getByText("Sincronize o orçamento antes de gerar o PDF.")).toBeInTheDocument();
  });
});
