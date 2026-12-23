import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Relatorio from "@/components/orcamento/Relatorio";
import * as sessao from "@/lib/auth/sessao";
import { abasRelatorio } from "@/lib/orcamentos/relatorio/abas";
import { servidorFalso } from "./apoio";
import { semearSincronizado } from "../proposta/apoio";
import { ROTA_PROPOSTA } from "../proposta/apoioAssinatura";

vi.mock("next/link", () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

beforeEach(() => vi.spyOn(sessao, "obterToken").mockReturnValue("jwt"));
afterEach(() => vi.restoreAllMocks());

describe("Relatório do orçamento aprovado (FR-007, CA-6)", () => {
  it("o registro tem as quatro abas, só a Proposta entregue", () => {
    expect(abasRelatorio.map((a) => a.rotulo)).toEqual(["Proposta", "Projeto para têmpera", "Plano de corte", "Guia instalador/cliente"]);
    expect(abasRelatorio.filter((a) => a.disponivel).map((a) => a.rotulo)).toEqual(["Proposta"]);
  });

  it("mostra quatro abas e a Proposta com a folha na aba inicial", async () => {
    const o = semearSincronizado("APROVADO");
    servidorFalso({ rotas: [ROTA_PROPOSTA("APROVADO")] });
    render(<Relatorio referencia={o.idLocal} />);
    expect(await screen.findAllByRole("tab")).toHaveLength(4);
    expect(screen.getByRole("tab", { name: "Proposta" })).toHaveAttribute("aria-selected", "true");
    expect(await screen.findByText("Box de banheiro")).toBeInTheDocument();
  });

  it("as abas das HUs 16, 17 e 18 mostram Disponível em breve.", async () => {
    const o = semearSincronizado("APROVADO");
    servidorFalso({ rotas: [ROTA_PROPOSTA("APROVADO")] });
    render(<Relatorio referencia={o.idLocal} />);
    for (const nome of ["Projeto para têmpera", "Plano de corte", "Guia instalador/cliente"]) {
      await userEvent.click(await screen.findByRole("tab", { name: nome }));
      expect(screen.getByRole("tab", { name: nome })).toHaveAttribute("aria-selected", "true");
      expect(screen.getByText("Disponível em breve.")).toBeInTheDocument();
      expect(screen.queryByText("Box de banheiro")).not.toBeInTheDocument();
    }
    await userEvent.click(screen.getByRole("tab", { name: "Proposta" }));
    expect(await screen.findByText("Box de banheiro")).toBeInTheDocument();
  });
});
