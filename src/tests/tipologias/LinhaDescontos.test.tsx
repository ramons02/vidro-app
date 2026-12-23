import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { abrirForm, campo } from "./apoioForm";

afterEach(() => vi.restoreAllMocks());

describe("linha, trespasse e desconto", () => {
  it("os valores vêm da linha e podem ser editados", async () => {
    abrirForm();
    const t = campo("Trespasse entre folhas (cm)");
    expect(t).toHaveValue("2,5");
    await userEvent.clear(t);
    await userEvent.type(t, "4,5");
    expect(t).toHaveValue("4,5");
  });

  it("trocar a linha sobrescreve a edição anterior", async () => {
    abrirForm();
    await userEvent.clear(campo("Desconto na altura da folha (cm)"));
    await userEvent.type(campo("Desconto na altura da folha (cm)"), "9");
    await userEvent.selectOptions(campo("Linha do perfil"), "2");
    expect(campo("Trespasse entre folhas (cm)")).toHaveValue("3,0");
    expect(campo("Desconto na altura da folha (cm)")).toHaveValue("4,0");
  });

  it("não deixa digitar mais de uma casa decimal", async () => {
    abrirForm();
    const t = campo("Trespasse entre folhas (cm)");
    await userEvent.clear(t);
    await userEvent.type(t, "3,55");
    expect(t).toHaveValue("3,5");
  });

  it("recusa valor negativo ao salvar", async () => {
    const f = vi.spyOn(globalThis, "fetch");
    abrirForm();
    const t = campo("Trespasse entre folhas (cm)");
    await userEvent.clear(t);
    await userEvent.type(t, "-3");
    const d = campo("Desconto na altura da folha (cm)");
    await userEvent.clear(d);
    await userEvent.type(d, "-1");
    await userEvent.type(campo("Nome"), "Teste");
    await userEvent.click(screen.getByRole("button", { name: "Salvar tipologia" }));
    expect(screen.getByText("O trespasse não pode ser negativo.")).toBeInTheDocument();
    expect(screen.getByText("O desconto não pode ser negativo.")).toBeInTheDocument();
    expect(f).not.toHaveBeenCalled();
  });

  it("recusa campo vazio e valor acima de 99,9", async () => {
    abrirForm();
    await userEvent.clear(campo("Trespasse entre folhas (cm)"));
    await userEvent.clear(campo("Desconto na altura da folha (cm)"));
    await userEvent.type(campo("Desconto na altura da folha (cm)"), "100");
    await userEvent.type(campo("Nome"), "Teste");
    await userEvent.click(screen.getByRole("button", { name: "Salvar tipologia" }));
    expect(screen.getByText("Informe o trespasse.")).toBeInTheDocument();
    expect(screen.getByText("Valor fora do limite permitido.")).toBeInTheDocument();
  });
});
