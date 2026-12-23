import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Proposta from "@/components/proposta/Proposta";
import * as sessao from "@/lib/auth/sessao";
import { lerRascunho } from "@/lib/orcamentos/local";
import { servidorFalso } from "../orcamento/apoio";
import { janelaFalsa, semearSincronizado } from "./apoio";

vi.mock("next/link", () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

beforeEach(() => vi.spyOn(sessao, "obterToken").mockReturnValue("jwt"));
afterEach(() => vi.restoreAllMocks());

describe("Enviar sem conexão (CA-5, FR-005, SC-003)", () => {
  it("avisa que o envio exige conexão, não chama a API e o orçamento segue Rascunho", async () => {
    const o = semearSincronizado();
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const { spy } = servidorFalso();
    const { abrir } = janelaFalsa();
    render(<Proposta referencia={o.idLocal} />);
    await screen.findByText("Proposta comercial #0148");
    await userEvent.click(screen.getByRole("button", { name: "Enviar por WhatsApp" }));
    expect(screen.getByText("O envio exige conexão. O orçamento continua como Rascunho.")).toBeInTheDocument();
    expect(spy).not.toHaveBeenCalled();
    expect(abrir).not.toHaveBeenCalled();
    expect(lerRascunho(o.idLocal)?.status).toBe("RASCUNHO");
    expect(screen.getByText("Rascunho")).toBeInTheDocument();
  });

  it("a proposta aparece sem conexão a partir dos dados guardados, com os valores do aparelho", async () => {
    const o = semearSincronizado();
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    servidorFalso();
    render(<Proposta referencia={o.idLocal} />);
    const folha = await screen.findByLabelText("Proposta");
    expect(folha).toHaveTextContent("Cliente: Maria Fernandes");
    expect(folha).toHaveTextContent("Vidro Temperado incolor 8mm");
    expect(folha).toHaveTextContent("120,0 x 190,0 cm, 1 un");
    expect(folha).toHaveTextContent("TotalR$ 996,36");
    expect(folha).toHaveTextContent("válida por 15 dias a partir do envio");
  });

  it("orçamento aguardando sincronização bloqueia o envio", async () => {
    const o = semearSincronizado("RASCUNHO", { sincronizado: false, idServidor: undefined, servidor: undefined, numeroFormatado: undefined });
    const { spy } = servidorFalso();
    render(<Proposta referencia={o.idLocal} />);
    await screen.findByLabelText("Proposta");
    await userEvent.click(screen.getByRole("button", { name: "Enviar por WhatsApp" }));
    expect(screen.getByText("Sincronize o orçamento antes de enviar.")).toBeInTheDocument();
    expect(spy.mock.calls.filter((c) => String(c[0]).includes("/enviar"))).toHaveLength(0);
  });
});
