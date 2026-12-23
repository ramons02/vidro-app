import { describe, expect, it } from "vitest";
import { lerPercentual, lerValidade, MSG_ORC, numeroFormatado } from "@/lib/orcamentos/entrada";

describe("percentual de instalação", () => {
  it("aceita de 0 a 100 com até duas casas, vírgula ou ponto", () => {
    expect(lerPercentual("15")).toEqual({ ok: true, valor: "15.00" });
    expect(lerPercentual("12,5")).toEqual({ ok: true, valor: "12.50" });
    expect(lerPercentual("0")).toEqual({ ok: true, valor: "0.00" });
    expect(lerPercentual("100")).toEqual({ ok: true, valor: "100.00" });
    expect(lerPercentual("7.25")).toEqual({ ok: true, valor: "7.25" });
  });
  it("recusa vazio, acima de 100, negativo e mais de duas casas", () => {
    for (const t of ["", "100,01", "101", "-1", "abc", "1,234"]) {
      expect(lerPercentual(t)).toEqual({ ok: false, mensagem: MSG_ORC.percentual });
    }
  });
});

describe("validade em dias", () => {
  it("aceita inteiros de 1 a 90", () => {
    expect(lerValidade("15")).toEqual({ ok: true, valor: 15 });
    expect(lerValidade("1")).toEqual({ ok: true, valor: 1 });
    expect(lerValidade("90")).toEqual({ ok: true, valor: 90 });
  });
  it("recusa vazio, zero, acima de 90 e não inteiro", () => {
    for (const t of ["", "0", "91", "1,5", "x"]) {
      expect(lerValidade(t)).toEqual({ ok: false, mensagem: MSG_ORC.validade });
    }
  });
});

describe("mensagens e número", () => {
  it("usa os textos exatos da especificação", () => {
    expect(MSG_ORC.cliente).toBe("Escolha o cliente.");
    expect(MSG_ORC.descricao).toBe("Informe a descrição da obra.");
    expect(MSG_ORC.materialInativo).toBe("Material inativo. Escolha outro tipo de vidro.");
  });
  it("formata o número com no mínimo 4 dígitos", () => {
    expect(numeroFormatado(1)).toBe("#0001");
    expect(numeroFormatado(148)).toBe("#0148");
    expect(numeroFormatado(12345)).toBe("#12345");
  });
});
