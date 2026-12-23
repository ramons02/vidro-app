import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Proposta from "@/components/proposta/Proposta";
import * as sessao from "@/lib/auth/sessao";
import { lerRascunho } from "@/lib/orcamentos/local";
import type { StatusOrcamento } from "@/lib/orcamentos/tipos";
import { ENVIO, servidorFalso } from "../orcamento/apoio";
import { janelaFalsa, ROTA_ENVIO, ROTAS_PROPOSTA, semearSincronizado } from "./apoio";

vi.mock("next/link", () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

beforeEach(() => vi.spyOn(sessao, "obterToken").mockReturnValue("jwt"));
afterEach(() => vi.restoreAllMocks());

describe("Reenviar por WhatsApp (FR-010)", () => {
  it.each<StatusOrcamento>(["ENVIADO", "APROVADO"])("%s: reabre a conversa com o mesmo link e o status não muda", async (status) => {
    const o = semearSincronizado(status, { numeroFormatado: "#0148" });
    const { pedidos } = servidorFalso({ rotas: [...ROTAS_PROPOSTA(status), ROTA_ENVIO] });
    const { aba } = janelaFalsa();
    render(<Proposta referencia={o.idLocal} />);
    await screen.findByText("Proposta comercial #0148");
    expect(screen.queryByRole("button", { name: "Enviar por WhatsApp" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Reenviar por WhatsApp" }));
    await waitFor(() => expect(aba.location.href).toBe(ENVIO.urlWhatsapp));
    expect(pedidos.filter((p) => p.metodo === "POST")).toHaveLength(1);
    expect(lerRascunho(o.idLocal)?.status).toBe(status);
  });

  it("Recusado: só visualização e PDF, sem botão de envio", async () => {
    const o = semearSincronizado("RECUSADO", { numeroFormatado: "#0148" });
    servidorFalso({ rotas: ROTAS_PROPOSTA("RECUSADO") });
    render(<Proposta referencia={o.idLocal} />);
    await screen.findByText("Proposta comercial #0148");
    expect(screen.queryByRole("button", { name: /WhatsApp/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Gerar PDF" })).toBeInTheDocument();
  });

  it("sem conexão o reenvio avisa que exige conexão, sem citar Rascunho", async () => {
    const o = semearSincronizado("ENVIADO", { numeroFormatado: "#0148" });
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    servidorFalso();
    render(<Proposta referencia={o.idLocal} />);
    await screen.findByText("Proposta comercial #0148");
    await userEvent.click(screen.getByRole("button", { name: "Reenviar por WhatsApp" }));
    expect(screen.getByText("O envio exige conexão.")).toBeInTheDocument();
    expect(screen.queryByText(/continua como Rascunho/)).toBeNull();
  });
});
