import { describe, expect, it } from "vitest";
import { areaBr, arredondarHalfUp, cmBr, MSG_FORA } from "@/lib/projetoTempera/tipos";

describe("arredondamento HALF_UP sem ponto flutuante (FR-005)", () => {
  it.each([
    ["2.0492", 2, "2.05"],
    ["2.0450", 2, "2.05"],
    ["2.0449", 2, "2.04"],
    ["0.0050", 2, "0.01"],
    ["0.0049", 2, "0.00"],
    ["9.9950", 2, "10.00"],
    ["4.33", 2, "4.33"],
    ["3", 2, "3.00"],
    ["1.25", 1, "1.3"],
  ])("%s com %i casas vira %s", (v, c, r) => expect(arredondarHalfUp(v, c)).toBe(r));
  it("área e medida em pt-BR", () => {
    expect(areaBr("2.0492")).toBe("2,05");
    expect(cmBr("47.0")).toBe("47,0");
  });
  it("aviso de itens fora no singular e no plural", () => {
    expect(MSG_FORA(1)).toBe("1 item de vidro não temperado ficou de fora.");
    expect(MSG_FORA(3)).toBe("3 itens de vidro não temperado ficaram de fora.");
  });
});
