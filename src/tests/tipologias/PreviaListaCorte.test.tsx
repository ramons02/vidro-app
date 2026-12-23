import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { abrirForm, campo } from "./apoioForm";

afterEach(() => vi.restoreAllMocks());

const linhaDa = (peca: string) => screen.getByRole("row", { name: new RegExp(peca) });

describe("prévia da lista de corte", () => {
  it("mostra as quatro peças para o vão de 200 x 120 cm com os valores da linha", () => {
    abrirForm();
    expect(screen.getByText(/vão exemplo 200 × 120 cm/)).toBeInTheDocument();
    expect(within(linhaDa("Marco superior/inferior")).getByText("200,0 cm")).toBeInTheDocument();
    expect(within(linhaDa("Marco lateral")).getByText("120,0 cm")).toBeInTheDocument();
    // 200 / 2 + 2,5 e 120 - 3,5
    expect(within(linhaDa("Folha travessa")).getByText("102,5 cm")).toBeInTheDocument();
    expect(within(linhaDa("Folha montante")).getByText("116,5 cm")).toBeInTheDocument();
  });

  it("a meia esquadria alterna o marco entre 45/45 e 90/90", async () => {
    abrirForm();
    expect(within(linhaDa("Marco lateral")).getByText("45° / 45°")).toBeInTheDocument();
    await userEvent.click(screen.getByLabelText("Marco com meia esquadria (corte 45°)"));
    expect(within(linhaDa("Marco lateral")).getByText("90° / 90°")).toBeInTheDocument();
    expect(within(linhaDa("Folha travessa")).getByText("90° / 90°")).toBeInTheDocument();
  });

  it("atualiza com folhas, trespasse e desconto", async () => {
    abrirForm();
    await userEvent.clear(campo("Nº de folhas"));
    await userEvent.type(campo("Nº de folhas"), "4");
    await userEvent.clear(campo("Trespasse entre folhas (cm)"));
    await userEvent.type(campo("Trespasse entre folhas (cm)"), "3");
    await userEvent.clear(campo("Desconto na altura da folha (cm)"));
    await userEvent.type(campo("Desconto na altura da folha (cm)"), "4");
    expect(within(linhaDa("Folha travessa")).getByText("53,0 cm")).toBeInTheDocument();
    expect(within(linhaDa("Folha montante")).getByText("116,0 cm")).toBeInTheDocument();
    expect(within(linhaDa("Folha travessa")).getByText("8")).toBeInTheDocument();
  });

  it("com o desconto máximo de 99,9 cm a prévia segue válida (o aviso de vão menor que o desconto é coberto no vetor P9)", async () => {
    abrirForm();
    await userEvent.clear(campo("Desconto na altura da folha (cm)"));
    await userEvent.type(campo("Desconto na altura da folha (cm)"), "99,9");
    expect(within(linhaDa("Folha montante")).getByText("20,1 cm")).toBeInTheDocument();
  });

  it("trocar para vidro descarta os campos de alumínio e ao voltar recomeçam com os padrões", async () => {
    abrirForm();
    await userEvent.clear(campo("Trespasse entre folhas (cm)"));
    await userEvent.type(campo("Trespasse entre folhas (cm)"), "7");
    await userEvent.selectOptions(campo("Categoria"), "VIDRO_TEMPERADO");
    expect(screen.queryByLabelText("Linha do perfil")).toBeNull();
    expect(screen.queryByLabelText("Trespasse entre folhas (cm)")).toBeNull();
    expect(screen.queryByRole("table")).toBeNull();
    await userEvent.selectOptions(campo("Categoria"), "ALUMINIO");
    expect(campo("Trespasse entre folhas (cm)")).toHaveValue("2,5");
    expect(screen.getByLabelText("Marco com meia esquadria (corte 45°)")).toBeChecked();
  });
});
