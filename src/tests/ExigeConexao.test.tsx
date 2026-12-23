import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ExigeConexao, { MSG_EXIGE_CONEXAO } from "@/components/offline/ExigeConexao";
import * as sessao from "@/lib/auth/sessao";
import PaginaFinanceiro from "@/app/sistema/financeiro/page";
import PaginaUsuarios from "@/app/sistema/usuarios/page";
import Materiais from "@/components/Materiais";

beforeEach(() => {
  vi.restoreAllMocks();
  sessao.reiniciarParaTeste();
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  vi.spyOn(sessao, "obterToken").mockReturnValue("jwt");
  vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Failed to fetch"));
});

describe("ExigeConexao", () => {
  it("texto exato da spec", () => {
    expect(MSG_EXIGE_CONEXAO).toBe("Esta ação precisa de conexão.");
  });

  it("sem conexão avisa e mantém o que foi preenchido", async () => {
    const u = userEvent.setup();
    render(
      <ExigeConexao>
        <label>
          Nome
          <input />
        </label>
      </ExigeConexao>,
    );
    expect(screen.getByRole("status")).toHaveTextContent("Esta ação precisa de conexão.");
    await u.type(screen.getByLabelText("Nome"), "Maria");
    expect(screen.getByLabelText("Nome")).toHaveValue("Maria");
    act(() => void window.dispatchEvent(new Event("offline")));
    expect(screen.getByLabelText("Nome")).toHaveValue("Maria");
  });

  it("com conexão não mostra o aviso", () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
    render(
      <ExigeConexao>
        <p>conteúdo</p>
      </ExigeConexao>,
    );
    expect(screen.queryByText("Esta ação precisa de conexão.")).toBeNull();
    expect(screen.getByText("conteúdo")).toBeInTheDocument();
  });

  it("usuários e financeiro avisam sem conexão", () => {
    const a = render(<PaginaUsuarios />);
    expect(screen.getAllByText("Esta ação precisa de conexão.").length).toBeGreaterThan(0);
    a.unmount();
    render(<PaginaFinanceiro />);
    expect(screen.getAllByText("Esta ação precisa de conexão.").length).toBeGreaterThan(0);
  });

  it("fornecedores avisam sem conexão", async () => {
    const u = userEvent.setup();
    render(<Materiais />);
    await u.click(screen.getByRole("tab", { name: "Fornecedores" }));
    expect(screen.getAllByText("Esta ação precisa de conexão.").length).toBeGreaterThan(0);
  });
});
