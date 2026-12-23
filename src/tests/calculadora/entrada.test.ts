import { describe, expect, it } from "vitest";
import { arredondarCampoMedida, lerMedidaCalc, lerQuantidadeCalc } from "@/lib/calculadora/entrada";

describe("medidas da calculadora", () => {
  it("aceita vírgula e ponto e devolve texto com ponto e 1 casa", () => {
    expect(lerMedidaCalc("120,5", "largura")).toEqual({ ok: true, valor: "120.5" });
    expect(lerMedidaCalc("120.5", "largura")).toEqual({ ok: true, valor: "120.5" });
    expect(lerMedidaCalc("120", "altura")).toEqual({ ok: true, valor: "120.0" });
    expect(lerMedidaCalc("1.000,0", "altura")).toEqual({ ok: true, valor: "1000.0" });
  });

  it("arredonda a 1 casa em HALF_UP", () => {
    expect(lerMedidaCalc("120,55", "largura")).toEqual({ ok: true, valor: "120.6" });
    expect(lerMedidaCalc("120,54", "largura")).toEqual({ ok: true, valor: "120.5" });
    expect(lerMedidaCalc("0,15", "largura")).toEqual({ ok: true, valor: "0.2" });
  });

  it("limites de 0,1 a 1.000,0 cm", () => {
    expect(lerMedidaCalc("0,1", "largura").ok).toBe(true);
    expect(lerMedidaCalc("1000", "largura").ok).toBe(true);
    expect(lerMedidaCalc("1000,04", "largura").ok).toBe(true);
    expect(lerMedidaCalc("1000,1", "largura")).toEqual({ ok: false, mensagem: "A largura deve ser de até 1.000,0 cm." });
    expect(lerMedidaCalc("1001", "altura")).toEqual({ ok: false, mensagem: "A altura deve ser de até 1.000,0 cm." });
  });

  it.each(["", "  ", "0", "0,04", "-5", "abc", "1,2,3"])("%j é inválido com a mensagem de informar", (t) => {
    expect(lerMedidaCalc(t, "largura")).toEqual({ ok: false, mensagem: "Informe a largura." });
    expect(lerMedidaCalc(t, "altura")).toEqual({ ok: false, mensagem: "Informe a altura." });
  });

  it("ao sair do campo mostra o valor arredondado com vírgula", () => {
    expect(arredondarCampoMedida("120,55")).toBe("120,6");
    expect(arredondarCampoMedida("120.5")).toBe("120,5");
    expect(arredondarCampoMedida("120")).toBe("120,0");
    expect(arredondarCampoMedida("abc")).toBe("abc");
    expect(arredondarCampoMedida("")).toBe("");
  });
});

describe("quantidade da calculadora", () => {
  it("aceita inteiros de 1 a 999", () => {
    expect(lerQuantidadeCalc("1")).toEqual({ ok: true, valor: "1" });
    expect(lerQuantidadeCalc("999")).toEqual({ ok: true, valor: "999" });
    expect(lerQuantidadeCalc("007")).toEqual({ ok: true, valor: "7" });
  });

  it.each(["", "0", "1000", "1,5", "1.5", "-2", "x"])("%j é inválido", (t) => {
    expect(lerQuantidadeCalc(t)).toEqual({ ok: false, mensagem: "Informe a quantidade." });
  });
});
