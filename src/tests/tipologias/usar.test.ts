import { describe, expect, it, vi } from "vitest";
import { criarUsar, enderecoUsar } from "@/lib/tipologias/usar";

describe("Usar", () => {
  it("monta o endereço do novo orçamento com a tipologia", () => {
    expect(enderecoUsar(9)).toBe("/sistema/orcamentos/novo?tipologia=9");
  });

  it("toque duplo abre um único orçamento", () => {
    const navegar = vi.fn();
    const usar = criarUsar(navegar);
    usar(9);
    usar(9);
    expect(navegar).toHaveBeenCalledTimes(1);
    expect(navegar).toHaveBeenCalledWith("/sistema/orcamentos/novo?tipologia=9");
  });
});
