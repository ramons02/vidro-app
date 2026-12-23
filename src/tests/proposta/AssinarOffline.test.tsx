import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Proposta from "@/components/proposta/Proposta";
import * as sessao from "@/lib/auth/sessao";
import { servidorFalso } from "../orcamento/apoio";
import { semearSincronizado } from "./apoio";
import { canvasFalso, ROTA_PROPOSTA, tracar } from "./apoioAssinatura";

vi.mock("next/link", () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

beforeEach(() => vi.spyOn(sessao, "obterToken").mockReturnValue("jwt"));
afterEach(() => vi.restoreAllMocks());

describe("Assinar sem conexão (FR-009)", () => {
  it("avisa que a assinatura exige conexão, não chama a API e mantém o desenho", async () => {
    const o = semearSincronizado("ENVIADO");
    const { ctx } = canvasFalso();
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const { spy } = servidorFalso();
    render(<Proposta referencia={o.idLocal} />);
    await screen.findByLabelText("Proposta");
    tracar();
    await userEvent.click(screen.getByRole("button", { name: "Assinar" }));
    expect(screen.getByText("A assinatura exige conexão.")).toBeInTheDocument();
    expect(spy.mock.calls.filter((c) => String(c[0]).includes("/assinatura"))).toHaveLength(0);
    expect(ctx.clearRect).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Assinar" })).toBeEnabled();
  });

  it("falha de rede ao enviar mantém o desenho e mostra o aviso", async () => {
    const o = semearSincronizado("ENVIADO");
    const { ctx } = canvasFalso();
    const { spy } = servidorFalso({ rotas: [ROTA_PROPOSTA("ENVIADO")] });
    render(<Proposta referencia={o.idLocal} />);
    await screen.findByLabelText("Proposta");
    tracar();
    const original = spy.getMockImplementation()!;
    spy.mockImplementation(async (e, i) => {
      if (String(e).includes("/assinatura")) throw new TypeError("rede");
      return original(e, i);
    });
    await userEvent.click(screen.getByRole("button", { name: "Assinar" }));
    expect(await screen.findByText("A assinatura exige conexão.")).toBeInTheDocument();
    expect(ctx.clearRect).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Assinar" })).toBeEnabled();
  });
});
