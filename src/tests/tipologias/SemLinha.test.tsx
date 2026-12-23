import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { linha } from "./apoio";
import { abrirForm, campo } from "./apoioForm";

afterEach(() => vi.restoreAllMocks());

describe("alumínio sem linha ativa", () => {
  it("mostra o aviso, o atalho e deixa Salvar desabilitado", () => {
    abrirForm([linha(3, "Antiga 20", false)]);
    expect(screen.getByText(/Cadastre uma linha de alumínio antes de criar esta tipologia\./)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Configurar linhas" })).toHaveAttribute("href", "/sistema/linhas-aluminio");
    expect(screen.getByRole("button", { name: "Salvar tipologia" })).toBeDisabled();
  });

  it("em vidro o formulário segue normal", async () => {
    abrirForm([]);
    await userEvent.selectOptions(campo("Categoria"), "VIDRO_COMUM");
    expect(screen.queryByText(/Cadastre uma linha/)).toBeNull();
    expect(screen.getByRole("button", { name: "Salvar tipologia" })).toBeEnabled();
  });
});
