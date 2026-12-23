import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Proposta from "@/components/proposta/Proposta";
import * as sessao from "@/lib/auth/sessao";
import { servidorFalso } from "../orcamento/apoio";
import { semearSincronizado } from "./apoio";
import { ASSINATURA, canvasFalso, PNG_FALSO, ROTA_GET_ASSINATURA, ROTA_POST_ASSINATURA, ROTA_PROPOSTA, tracar } from "./apoioAssinatura";

vi.mock("next/link", () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

beforeEach(() => vi.spyOn(sessao, "obterToken").mockReturnValue("jwt"));
afterEach(() => vi.restoreAllMocks());

function chamadas(spy: ReturnType<typeof servidorFalso>["spy"]) {
  return spy.mock.calls.filter((c) => String(c[0]).endsWith("/assinatura") && (c[1]?.method ?? "GET") === "POST");
}

async function abrirEAssinar(rotas: ReturnType<typeof ROTA_POST_ASSINATURA>[], status: "ENVIADO" | "APROVADO" = "ENVIADO") {
  const o = semearSincronizado(status);
  canvasFalso();
  const s = servidorFalso({ rotas: [ROTA_PROPOSTA(status), ...rotas] });
  render(<Proposta referencia={o.idLocal} />);
  await screen.findByLabelText("Proposta");
  tracar();
  return s;
}

describe("Registrar a assinatura (CA-4, FR-004, FR-014)", () => {
  it("envia o PNG em base64 puro, mostra a frase com a data e troca o campo pela imagem", async () => {
    const { pedidos, spy } = await abrirEAssinar([ROTA_POST_ASSINATURA()]);
    await userEvent.click(screen.getByRole("button", { name: "Assinar" }));
    expect(await screen.findByText("Assinado eletronicamente em 23/12/2026 10:20")).toBeInTheDocument();
    expect(chamadas(spy)).toHaveLength(1);
    expect(pedidos.find((p) => p.metodo === "POST")?.corpo).toEqual({ imagemPng: PNG_FALSO });
    expect(screen.getByAltText("Assinatura de Maria Fernandes")).toHaveAttribute("src", `data:image/png;base64,${PNG_FALSO}`);
    expect(screen.queryByLabelText("Área de assinatura")).not.toBeInTheDocument();
    expect(screen.getByText(/3F9A-12BC-77D0-A1E4/)).toBeInTheDocument();
    expect(screen.getByText("Enviado")).toBeInTheDocument();
  });

  it("duplo toque em Assinar envia uma única vez", async () => {
    const { spy } = await abrirEAssinar([ROTA_POST_ASSINATURA()]);
    const botao = screen.getByRole("button", { name: "Assinar" });
    await userEvent.dblClick(botao);
    await screen.findByText("Assinado eletronicamente em 23/12/2026 10:20");
    expect(chamadas(spy)).toHaveLength(1);
  });

  it("não guarda a imagem no armazenamento do aparelho", async () => {
    await abrirEAssinar([ROTA_POST_ASSINATURA()]);
    await userEvent.click(screen.getByRole("button", { name: "Assinar" }));
    await screen.findByText("Assinado eletronicamente em 23/12/2026 10:20");
    for (const arm of [localStorage, sessionStorage]) {
      for (let i = 0; i < arm.length; i++) {
        expect(arm.getItem(arm.key(i)!)).not.toContain(PNG_FALSO);
      }
    }
  });

  it("imagem recusada (400) mostra a mensagem e limpa o campo para desenhar de novo", async () => {
    await abrirEAssinar([ROTA_POST_ASSINATURA({ status: 400, mensagem: "Assinatura inválida. Desenhe novamente." })]);
    await userEvent.click(screen.getByRole("button", { name: "Assinar" }));
    expect(await screen.findByText("Assinatura inválida. Desenhe novamente.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Assinar" })).toBeDisabled();
  });

  it("falha do servidor (500) mostra a mensagem e mantém o desenho", async () => {
    await abrirEAssinar([ROTA_POST_ASSINATURA({ status: 500 })]);
    await userEvent.click(screen.getByRole("button", { name: "Assinar" }));
    expect(await screen.findByText("Não foi possível registrar a assinatura. Tente novamente.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Assinar" })).toBeEnabled();
  });

  it("proposta já assinada (409) mostra a assinatura gravada e a mensagem", async () => {
    await abrirEAssinar([ROTA_POST_ASSINATURA({ status: 409, mensagem: "Proposta já assinada." }), ROTA_GET_ASSINATURA() as never]);
    await userEvent.click(screen.getByRole("button", { name: "Assinar" }));
    expect(await screen.findByText("Assinado eletronicamente em 23/12/2026 10:20")).toBeInTheDocument();
    expect(screen.getByText("Proposta já assinada.")).toBeInTheDocument();
  });

  it("ao recarregar uma proposta assinada mostra a frase e busca a imagem", async () => {
    const o = semearSincronizado("ENVIADO");
    servidorFalso({ rotas: [ROTA_PROPOSTA("ENVIADO", { assinadoEmTexto: ASSINATURA.assinadoEmTexto, assinadoPor: ASSINATURA.assinadoPor, codigoVerificacao: ASSINATURA.codigoVerificacao }), ROTA_GET_ASSINATURA() as never] });
    render(<Proposta referencia={o.idLocal} />);
    expect(await screen.findByText("Assinado eletronicamente em 23/12/2026 10:20")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByAltText("Assinatura de Maria Fernandes")).toBeInTheDocument());
  });
});
