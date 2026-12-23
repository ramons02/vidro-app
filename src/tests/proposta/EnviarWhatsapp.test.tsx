import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Proposta from "@/components/proposta/Proposta";
import * as sessao from "@/lib/auth/sessao";
import { lerRascunho } from "@/lib/orcamentos/local";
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

async function abrir(extra = {}) {
  const o = semearSincronizado("RASCUNHO", extra);
  render(<Proposta referencia={o.idLocal} />);
  await screen.findByText("Proposta comercial #0148");
  return o;
}

describe("Enviar por WhatsApp (CA-3, CA-4, FR-003)", () => {
  it("chama /enviar, abre o endereço do WhatsApp e marca o orçamento como Enviado", async () => {
    const { pedidos } = servidorFalso({ rotas: [...ROTAS_PROPOSTA(), ROTA_ENVIO] });
    const { aba } = janelaFalsa();
    const o = await abrir();
    await userEvent.click(screen.getByRole("button", { name: "Enviar por WhatsApp" }));
    await waitFor(() => expect(aba.location.href).toBe(ENVIO.urlWhatsapp));
    expect(pedidos.filter((p) => p.metodo === "POST" && p.caminho.endsWith("/enviar"))).toHaveLength(1);
    expect(await screen.findByText("Enviado")).toBeInTheDocument();
    expect(lerRascunho(o.idLocal)?.status).toBe("ENVIADO");
    expect(screen.getByRole("button", { name: "Reenviar por WhatsApp" })).toBeInTheDocument();
    expect(aba.opener).toBeNull();
  });

  it("duplo toque envia uma vez só", async () => {
    const { pedidos } = servidorFalso({ rotas: [...ROTAS_PROPOSTA(), ROTA_ENVIO] });
    janelaFalsa();
    await abrir();
    await userEvent.dblClick(screen.getByRole("button", { name: "Enviar por WhatsApp" }));
    await screen.findByText("Enviado");
    expect(pedidos.filter((p) => p.metodo === "POST" && p.caminho.endsWith("/enviar"))).toHaveLength(1);
  });

  it("pop-up bloqueado mostra o botão Abrir WhatsApp com o mesmo endereço e mantém o status Enviado", async () => {
    servidorFalso({ rotas: [...ROTAS_PROPOSTA(), ROTA_ENVIO] });
    janelaFalsa(true);
    const o = await abrir();
    await userEvent.click(screen.getByRole("button", { name: "Enviar por WhatsApp" }));
    const link = await screen.findByRole("link", { name: "Abrir WhatsApp" });
    expect(link).toHaveAttribute("href", ENVIO.urlWhatsapp);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
    expect(lerRascunho(o.idLocal)?.status).toBe("ENVIADO");
  });

  it("recusa de negócio mostra a mensagem, fecha a aba e o orçamento continua Rascunho", async () => {
    servidorFalso({
      rotas: [...ROTAS_PROPOSTA(), { metodo: "POST", caminho: /enviar$/, responder: () => ({ status: 422, corpo: { mensagem: "O cliente não tem telefone cadastrado." } }) }],
    });
    const { aba } = janelaFalsa();
    const o = await abrir();
    await userEvent.click(screen.getByRole("button", { name: "Enviar por WhatsApp" }));
    expect(await screen.findByText("O cliente não tem telefone cadastrado.")).toBeInTheDocument();
    expect(aba.close).toHaveBeenCalled();
    expect(lerRascunho(o.idLocal)?.status).toBe("RASCUNHO");
    expect(screen.getByRole("button", { name: "Enviar por WhatsApp" })).toBeEnabled();
  });

  it("falha ao gerar o PDF no envio mostra a mensagem e nada muda", async () => {
    servidorFalso({
      rotas: [...ROTAS_PROPOSTA(), { metodo: "POST", caminho: /enviar$/, responder: () => ({ status: 500, corpo: { mensagem: "interno" } }) }],
    });
    janelaFalsa();
    const o = await abrir();
    await userEvent.click(screen.getByRole("button", { name: "Enviar por WhatsApp" }));
    expect(await screen.findByText("Não foi possível gerar a proposta. Tente novamente.")).toBeInTheDocument();
    expect(lerRascunho(o.idLocal)?.status).toBe("RASCUNHO");
  });

  it("o endereço com o token não vai para o console nem para o armazenamento", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const erro = vi.spyOn(console, "error").mockImplementation(() => {});
    servidorFalso({ rotas: [...ROTAS_PROPOSTA(), ROTA_ENVIO] });
    janelaFalsa(true);
    await abrir();
    await userEvent.click(screen.getByRole("button", { name: "Enviar por WhatsApp" }));
    await screen.findByRole("link", { name: "Abrir WhatsApp" });
    const bruto = JSON.stringify(Object.fromEntries(Object.entries(window.localStorage)));
    expect(bruto).not.toContain("TOKEN");
    expect(bruto).not.toContain("wa.me");
    expect(JSON.stringify([...log.mock.calls, ...erro.mock.calls])).not.toContain("TOKEN");
  });
});
