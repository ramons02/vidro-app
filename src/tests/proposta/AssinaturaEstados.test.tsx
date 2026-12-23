import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Proposta from "@/components/proposta/Proposta";
import * as sessao from "@/lib/auth/sessao";
import { servidorFalso } from "../orcamento/apoio";
import { semearSincronizado } from "./apoio";
import { ASSINATURA, canvasFalso, ROTA_GET_ASSINATURA, ROTA_POST_ASSINATURA, ROTA_PROPOSTA, tracar } from "./apoioAssinatura";

vi.mock("next/link", () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

beforeEach(() => vi.spyOn(sessao, "obterToken").mockReturnValue("jwt"));
afterEach(() => vi.restoreAllMocks());

const resumo = { assinadoEmTexto: ASSINATURA.assinadoEmTexto, assinadoPor: ASSINATURA.assinadoPor, codigoVerificacao: ASSINATURA.codigoVerificacao };

describe("Estados do campo e atalho de aprovação (CA-5, FR-005, FR-007)", () => {
  it("Rascunho: campo desabilitado com o aviso e sem registro", async () => {
    const o = semearSincronizado("RASCUNHO");
    canvasFalso();
    servidorFalso({ rotas: [ROTA_PROPOSTA("RASCUNHO")] });
    render(<Proposta referencia={o.idLocal} />);
    await screen.findByLabelText("Proposta");
    expect(screen.getByText("Envie a proposta para colher a assinatura.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Assinar" })).toBeDisabled();
    tracar();
    expect(screen.getByRole("button", { name: "Assinar" })).toBeDisabled();
  });

  it("Recusado: sem campo de assinatura", async () => {
    const o = semearSincronizado("RECUSADO");
    servidorFalso({ rotas: [ROTA_PROPOSTA("RECUSADO")] });
    render(<Proposta referencia={o.idLocal} />);
    await screen.findByLabelText("Proposta");
    expect(screen.queryByLabelText("Área de assinatura")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Assinar" })).not.toBeInTheDocument();
  });

  it("depois de assinar o status segue Enviado e aparece Marcar como Aprovado", async () => {
    const o = semearSincronizado("ENVIADO");
    canvasFalso();
    servidorFalso({ rotas: [ROTA_PROPOSTA("ENVIADO"), ROTA_POST_ASSINATURA()] });
    render(<Proposta referencia={o.idLocal} />);
    await screen.findByLabelText("Proposta");
    expect(screen.queryByRole("button", { name: "Marcar como Aprovado" })).not.toBeInTheDocument();
    tracar();
    await userEvent.click(screen.getByRole("button", { name: "Assinar" }));
    expect(await screen.findByRole("button", { name: "Marcar como Aprovado" })).toBeInTheDocument();
    expect(screen.getByText("Enviado")).toBeInTheDocument();
  });

  it("Marcar como Aprovado chama a aprovação e passa o status para Aprovado", async () => {
    const o = semearSincronizado("ENVIADO");
    const { spy } = servidorFalso({
      rotas: [
        ROTA_PROPOSTA("ENVIADO", resumo),
        ROTA_GET_ASSINATURA() as never,
        { metodo: "POST", caminho: /orcamentos\/41\/aprovar$/, responder: () => ({ status: 200, corpo: { mensagem: "Orçamento aprovado.", dados: { status: "APROVADO" } } }) },
      ],
    });
    render(<Proposta referencia={o.idLocal} />);
    await userEvent.click(await screen.findByRole("button", { name: "Marcar como Aprovado" }));
    await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    expect(await screen.findByText("Aprovado")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Marcar como Aprovado" })).not.toBeInTheDocument();
    expect(spy.mock.calls.some((c) => String(c[0]).endsWith("/aprovar"))).toBe(true);
  });

  it("Aprovado e assinado: mostra a assinatura sem o atalho", async () => {
    const o = semearSincronizado("APROVADO");
    servidorFalso({ rotas: [ROTA_PROPOSTA("APROVADO", resumo), ROTA_GET_ASSINATURA() as never] });
    render(<Proposta referencia={o.idLocal} />);
    expect(await screen.findByText("Assinado eletronicamente em 23/12/2026 10:20")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Marcar como Aprovado" })).not.toBeInTheDocument();
  });
});
