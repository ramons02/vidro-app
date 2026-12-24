import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Proposta from "@/components/proposta/Proposta";
import * as sessao from "@/lib/auth/sessao";
import { servidorFalso } from "./apoio";
import { semearSincronizado } from "../proposta/apoio";
import { ASSINATURA, ROTA_GET_ASSINATURA, ROTA_PROPOSTA } from "../proposta/apoioAssinatura";

vi.mock("next/link", () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

beforeEach(() => vi.spyOn(sessao, "obterToken").mockReturnValue("jwt"));
afterEach(() => vi.restoreAllMocks());

const resumoAssinatura = { assinadoEmTexto: ASSINATURA.assinadoEmTexto, assinadoPor: ASSINATURA.assinadoPor, codigoVerificacao: ASSINATURA.codigoVerificacao };

function rotaDecisao(acao: "aprovar" | "recusar", resposta: { status: number; mensagem: string }) {
  return {
    metodo: "POST",
    caminho: new RegExp(`orcamentos/41/${acao}$`),
    responder: () => ({ status: resposta.status, corpo: { mensagem: resposta.mensagem, dados: resposta.status === 200 ? {} : null } }),
  };
}

const chamadas = (spy: ReturnType<typeof servidorFalso>["spy"], acao: string) =>
  spy.mock.calls.filter((c) => String(c[0]).endsWith(`/${acao}`)).length;

describe("Aprovar e recusar na proposta (CA-5, FR-005, FR-009, FR-015)", () => {
  it("só o orçamento Enviado mostra Aprovar e Recusar", async () => {
    for (const status of ["RASCUNHO", "APROVADO", "RECUSADO"] as const) {
      const o = semearSincronizado(status);
      servidorFalso({ rotas: [ROTA_PROPOSTA(status)] });
      const { unmount } = render(<Proposta referencia={o.idLocal} />);
      await screen.findByLabelText("Proposta");
      expect(screen.queryByRole("button", { name: "Aprovar" })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Recusar" })).not.toBeInTheDocument();
      unmount();
      window.localStorage.clear();
    }
    const o = semearSincronizado("ENVIADO");
    servidorFalso({ rotas: [ROTA_PROPOSTA("ENVIADO")] });
    render(<Proposta referencia={o.idLocal} />);
    await screen.findByLabelText("Proposta");
    expect(screen.getByRole("button", { name: "Aprovar" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Recusar" })).toBeInTheDocument();
  });

  it("Cancelar na confirmação não grava", async () => {
    const o = semearSincronizado("ENVIADO");
    const { spy } = servidorFalso({ rotas: [ROTA_PROPOSTA("ENVIADO"), rotaDecisao("aprovar", { status: 200, mensagem: "Orçamento aprovado." })] });
    render(<Proposta referencia={o.idLocal} />);
    await userEvent.click(await screen.findByRole("button", { name: "Aprovar" }));
    expect(screen.getByRole("alertdialog")).toHaveTextContent("A decisão é definitiva.");
    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(chamadas(spy, "aprovar")).toBe(0);
    expect(screen.getByRole("button", { name: "Aprovar" })).toBeInTheDocument();
  });

  it("Confirmar aprova uma vez, mesmo com duplo toque, e mostra Aprovado", async () => {
    const o = semearSincronizado("ENVIADO");
    const { spy } = servidorFalso({ rotas: [ROTA_PROPOSTA("ENVIADO"), rotaDecisao("aprovar", { status: 200, mensagem: "Orçamento aprovado." })] });
    render(<Proposta referencia={o.idLocal} />);
    await userEvent.click(await screen.findByRole("button", { name: "Aprovar" }));
    const confirmar = screen.getByRole("button", { name: "Confirmar" });
    await userEvent.dblClick(confirmar);
    expect(await screen.findByText("Orçamento aprovado.")).toBeInTheDocument();
    expect(chamadas(spy, "aprovar")).toBe(1);
    expect(screen.getByText("Aprovado")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Aprovar" })).not.toBeInTheDocument();
  });

  it("Confirmar a recusa chama a API e mostra Recusado", async () => {
    const o = semearSincronizado("ENVIADO");
    const { spy } = servidorFalso({ rotas: [ROTA_PROPOSTA("ENVIADO"), rotaDecisao("recusar", { status: 200, mensagem: "Orçamento recusado." })] });
    render(<Proposta referencia={o.idLocal} />);
    await userEvent.click(await screen.findByRole("button", { name: "Recusar" }));
    await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    expect(await screen.findByText("Orçamento recusado.")).toBeInTheDocument();
    expect(chamadas(spy, "recusar")).toBe(1);
    expect(screen.getByText("Recusado")).toBeInTheDocument();
    expect(screen.getByText("Orçamento recusado: só visualização e PDF.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Recusar" })).not.toBeInTheDocument();
  });

  it("recusar orçamento assinado mostra a mensagem do servidor e mantém o status", async () => {
    const o = semearSincronizado("ENVIADO");
    servidorFalso({
      rotas: [ROTA_PROPOSTA("ENVIADO", resumoAssinatura), ROTA_GET_ASSINATURA() as never, rotaDecisao("recusar", { status: 409, mensagem: "Orçamento assinado não pode ser recusado." })],
    });
    render(<Proposta referencia={o.idLocal} />);
    await userEvent.click(await screen.findByRole("button", { name: "Recusar" }));
    await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Orçamento assinado não pode ser recusado.");
    expect(screen.getByText("Enviado")).toBeInTheDocument();
  });

  it("estado inválido no servidor mostra a mensagem do contrato", async () => {
    const o = semearSincronizado("ENVIADO");
    servidorFalso({ rotas: [ROTA_PROPOSTA("ENVIADO"), rotaDecisao("aprovar", { status: 409, mensagem: "Só orçamento Enviado pode ser aprovado ou recusado." })] });
    render(<Proposta referencia={o.idLocal} />);
    await userEvent.click(await screen.findByRole("button", { name: "Aprovar" }));
    await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Só orçamento Enviado pode ser aprovado ou recusado.");
  });

  it("o atalho Marcar como Aprovado também pede confirmação", async () => {
    const o = semearSincronizado("ENVIADO");
    const { spy } = servidorFalso({
      rotas: [ROTA_PROPOSTA("ENVIADO", resumoAssinatura), ROTA_GET_ASSINATURA() as never, rotaDecisao("aprovar", { status: 200, mensagem: "Orçamento aprovado." })],
    });
    render(<Proposta referencia={o.idLocal} />);
    await userEvent.click(await screen.findByRole("button", { name: "Marcar como Aprovado" }));
    expect(chamadas(spy, "aprovar")).toBe(0);
    await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    expect(await screen.findByText("Orçamento aprovado.")).toBeInTheDocument();
    expect(chamadas(spy, "aprovar")).toBe(1);
  });
});
