import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Financeiro from "@/components/financeiro/Financeiro";
import * as sessao from "@/lib/auth/sessao";
import { servidorFalso } from "./orcamento/apoio";
import { OBRAS, resumo } from "./financeiroApoio";

beforeEach(() => vi.spyOn(sessao, "obterToken").mockReturnValue("jwt"));
afterEach(() => vi.restoreAllMocks());

const rotas = () => [
  { metodo: "GET", caminho: /financeiro\/resumo$/, responder: () => ({ status: 200, corpo: { dados: resumo() } }) },
  { metodo: "GET", caminho: /financeiro\/obras$/, responder: () => ({ status: 200, corpo: { dados: OBRAS } }) },
  { metodo: "POST", caminho: /lancamentos$/, responder: () => ({ status: 201, corpo: { dados: { id: 1 } } }) },
];

describe("Financeiro sem conexão (FR-011)", () => {
  it("sem conexão ao abrir avisa e não chama a API", async () => {
    const s = servidorFalso({ rotas: rotas() });
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    render(<Financeiro />);
    expect(await screen.findByText(/Sem conexão. Conecte-se para ver o financeiro./)).toBeInTheDocument();
    expect(s.pedidos).toHaveLength(0);
  });

  it("sem conexão ao salvar avisa, mantém o digitado e não chama a API", async () => {
    const s = servidorFalso({ rotas: rotas() });
    render(<Financeiro />);
    await userEvent.click(await screen.findByRole("button", { name: "Novo lançamento" }));
    await userEvent.selectOptions(screen.getByLabelText("Obra"), "144");
    await userEvent.type(screen.getByLabelText("Valor (R$)"), "925,00");
    await userEvent.type(screen.getByLabelText("Descrição (opcional)"), "Entrada");
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(screen.getByText("Sem conexão. Conecte-se para salvar o lançamento.")).toBeInTheDocument();
    expect(screen.getByLabelText("Valor (R$)")).toHaveValue("925,00");
    expect(screen.getByLabelText("Descrição (opcional)")).toHaveValue("Entrada");
    expect(s.pedidos.filter((p) => p.metodo === "POST")).toHaveLength(0);
  });

  it("falha de rede na chamada também avisa e mantém o digitado", async () => {
    servidorFalso({ rotas: rotas() });
    render(<Financeiro />);
    await userEvent.click(await screen.findByRole("button", { name: "Novo lançamento" }));
    await userEvent.selectOptions(screen.getByLabelText("Obra"), "144");
    await userEvent.type(screen.getByLabelText("Valor (R$)"), "310,50");
    (globalThis.fetch as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new TypeError("falhou"));
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(await screen.findByText("Sem conexão. Conecte-se para salvar o lançamento.")).toBeInTheDocument();
    expect(screen.getByLabelText("Valor (R$)")).toHaveValue("310,50");
  });
});
