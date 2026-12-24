import { describe, expect, it } from "vitest";
import { formatarQuantidade, lerQuantidade, MSG_QUANTIDADE } from "@/lib/estoque/quantidade";
import { formatarData, hojeIso } from "@/lib/estoque/datas";

describe("lerQuantidade (FR-005)", () => {
  it("aceita vírgula decimal em m² e devolve texto com ponto", () => {
    expect(lerQuantidade("2,5", "m²")).toEqual({ ok: true, valor: "2.5" });
    expect(lerQuantidade("0,125", "m²")).toEqual({ ok: true, valor: "0.125" });
    expect(lerQuantidade("1.250,5", "m²")).toEqual({ ok: true, valor: "1250.5" });
  });

  it("não perde precisão em valores grandes (sem Number)", () => {
    expect(lerQuantidade("12345678901,123", "m²")).toEqual({ ok: true, valor: "12345678901.123" });
  });

  it("aceita inteiros nas unidades inteiras", () => {
    expect(lerQuantidade("10", "barra")).toEqual({ ok: true, valor: "10" });
    expect(lerQuantidade("3", "un")).toEqual({ ok: true, valor: "3" });
    expect(lerQuantidade("2", "kit")).toEqual({ ok: true, valor: "2" });
  });

  it("recusa fração nas unidades inteiras", () => {
    for (const u of ["un", "kit", "barra"]) {
      expect(lerQuantidade("1,5", u)).toEqual({ ok: false, mensagem: MSG_QUANTIDADE.inteira });
    }
    expect(MSG_QUANTIDADE.inteira).toBe("Esta unidade aceita apenas quantidades inteiras.");
  });

  it("recusa mais de 3 casas em m²", () => {
    expect(lerQuantidade("1,2345", "m²")).toEqual({ ok: false, mensagem: "Use até 3 casas decimais." });
  });

  it("recusa vazio, zero, negativo e texto", () => {
    for (const t of ["", "  ", "0", "0,000", "-1", "abc", "1,,2"]) {
      expect(lerQuantidade(t, "m²")).toEqual({ ok: false, mensagem: "Informe uma quantidade maior que zero." });
    }
  });

  it("zero é aceito para o mínimo, e só ele", () => {
    expect(lerQuantidade("0", "un", { minimo: true })).toEqual({ ok: true, valor: "0" });
    expect(lerQuantidade("0,0", "m²", { minimo: true })).toEqual({ ok: true, valor: "0" });
    expect(lerQuantidade("", "un", { minimo: true })).toEqual({ ok: false, mensagem: "Informe um mínimo válido." });
    expect(lerQuantidade("-2", "un", { minimo: true })).toEqual({ ok: false, mensagem: "Informe um mínimo válido." });
    expect(lerQuantidade("1,5", "un", { minimo: true })).toEqual({ ok: false, mensagem: MSG_QUANTIDADE.inteira });
  });
});

describe("formatarQuantidade", () => {
  it("m² mostra até 3 casas sem zeros sobrando, com vírgula", () => {
    expect(formatarQuantidade("12.500", "m²")).toBe("12,5 m²");
    expect(formatarQuantidade("2.000", "m²")).toBe("2 m²");
    expect(formatarQuantidade("0.125", "m²")).toBe("0,125 m²");
  });
  it("unidades inteiras sem casas e com milhar", () => {
    expect(formatarQuantidade("4.000", "barra")).toBe("4 barra");
    expect(formatarQuantidade("1234.000", "un")).toBe("1.234 un");
  });
});

describe("datas", () => {
  it("hojeIso usa o dia local", () => {
    expect(hojeIso(new Date(2026, 11, 3, 23, 59))).toBe("2026-12-03");
  });
  it("formatarData exibe dd/mm/aaaa", () => {
    expect(formatarData("2026-12-23")).toBe("23/12/2026");
  });
});
