import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import FornecedorForm from "@/components/fornecedores/FornecedorForm";
import FornecedorRemocao from "@/components/fornecedores/FornecedorRemocao";
import * as api from "@/lib/fornecedores/api";
import { forn, preparar } from "./apoio";

beforeEach(() => {
  preparar();
  vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
});

describe("Fornecedores sem conexão (HU-22)", () => {
  it("salvar avisa e mantém o que foi digitado", async () => {
    const u = userEvent.setup();
    const criar = vi.spyOn(api, "criarFornecedor");
    render(<FornecedorForm onSalvo={() => {}} onCancelar={() => {}} />);
    await u.type(screen.getByLabelText("Nome"), "Novo");
    await u.type(screen.getByLabelText("Telefone"), "3133334444");
    await u.click(screen.getByLabelText("Vidro"));
    await u.type(screen.getByLabelText(/Prazo/), "4");
    await u.click(screen.getByRole("button", { name: "Salvar" }));
    expect(screen.getAllByText("Esta ação precisa de conexão.").length).toBeGreaterThan(0);
    expect(criar).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Nome")).toHaveValue("Novo");
    expect(screen.getByLabelText("Telefone")).toHaveValue("(31) 3333-4444");
  });

  it("remover avisa e não chama a API", async () => {
    const u = userEvent.setup();
    const remover = vi.spyOn(api, "removerFornecedor");
    render(<FornecedorRemocao fornecedor={forn()} onCancelar={() => {}} onInativado={() => {}} onRemovido={() => {}} />);
    await u.click(screen.getByRole("button", { name: "Remover" }));
    expect(screen.getAllByText("Esta ação precisa de conexão.").length).toBeGreaterThan(0);
    expect(remover).not.toHaveBeenCalled();
  });
});
