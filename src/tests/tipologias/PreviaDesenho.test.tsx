import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { abrirForm, campo } from "./apoioForm";

afterEach(() => vi.restoreAllMocks());

const desenho = () => screen.getByLabelText("Prévia do desenho").querySelector("svg") as SVGSVGElement;

describe("prévia do desenho", () => {
  it("muda ao alterar categoria, folhas e modelo, sem chamar o servidor", async () => {
    const f = vi.spyOn(globalThis, "fetch");
    abrirForm();
    expect(desenho().getAttribute("data-categoria")).toBe("ALUMINIO");
    expect(desenho().getAttribute("data-folhas")).toBe("2");

    await userEvent.selectOptions(campo("Categoria"), "VIDRO_COMUM");
    expect(desenho().getAttribute("data-categoria")).toBe("VIDRO_COMUM");

    await userEvent.clear(campo("Nº de folhas"));
    await userEvent.type(campo("Nº de folhas"), "5");
    expect(desenho().getAttribute("data-folhas")).toBe("5");
    expect(desenho().querySelectorAll('[data-parte="divisoria"]')).toHaveLength(4);

    await userEvent.selectOptions(campo("Modelo do desenho"), "PORTA");
    expect(desenho().querySelector('[data-parte="macaneta"]')).not.toBeNull();
    expect(f).not.toHaveBeenCalled();
  });
});
