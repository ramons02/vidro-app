import { describe, expect, it } from "vitest";
import { formatarPreco, MSG_PRECO, parsePreco, precoParaCampo } from "@/lib/dinheiro";

function ok(entrada: string) {
  const r = parsePreco(entrada);
  if (!r.ok) throw new Error(`recusou ${entrada}: ${r.mensagem}`);
  return r.valor;
}

describe("parsePreco", () => {
  it("aceita milhar, vírgula e inteiro (CA-6)", () => {
    expect(ok("1.234,56")).toBe("1234.56");
    expect(ok("1234,56")).toBe("1234.56");
    expect(ok("1234")).toBe("1234.00");
    expect(ok("380,5")).toBe("380.50");
    expect(ok("  28,00 ")).toBe("28.00");
    expect(ok("0,01")).toBe("0.01");
    expect(ok("999.999,99")).toBe("999999.99");
  });

  it("recusa ponto decimal e mais de 2 casas, sem arredondar", () => {
    for (const e of ["12.5", "1234.56", "12,345", "0,001", "1,2,3", "12,", ",5"]) {
      expect(parsePreco(e)).toEqual({ ok: false, mensagem: MSG_PRECO.formato });
    }
  });

  it("recusa zero, negativo e acima do limite com a mensagem de faixa", () => {
    for (const e of ["0", "0,00", "-5", "-0,01", "1.000.000,00"]) {
      const r = parsePreco(e);
      expect(r.ok).toBe(false);
    }
    expect(parsePreco("0,00")).toEqual({ ok: false, mensagem: MSG_PRECO.faixa });
    expect(parsePreco("-5")).toEqual({ ok: false, mensagem: MSG_PRECO.faixa });
    expect(parsePreco("1.000.000,00")).toEqual({ ok: false, mensagem: MSG_PRECO.faixa });
  });

  it("vazio ou texto sem número pede o preço", () => {
    for (const e of ["", "   ", "abc", "R$"]) {
      expect(parsePreco(e)).toEqual({ ok: false, mensagem: MSG_PRECO.vazio });
    }
  });

  it("1000 valores: o lido, o gravado e o exibido são iguais, sem diferença de centavo (SC-002)", () => {
    for (let i = 0; i < 1000; i++) {
      // Passo grande e variado para cobrir de R$ 0,01 a R$ 999.999,99, com 0, 1 e 2 casas.
      const centavos = i === 999 ? 99999999 : 1 + ((i * 100003 + i * i * 7) % 99999999);
      const inteiro = Math.floor(centavos / 100);
      const frac = String(centavos % 100).padStart(2, "0");
      const gravado = `${inteiro}.${frac}`;
      const milhar = String(inteiro).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
      const entradas = [`${inteiro},${frac}`, `${milhar},${frac}`];
      if (frac === "00") entradas.push(String(inteiro), `${milhar}`);
      if (frac.endsWith("0")) entradas.push(`${inteiro},${frac[0]}`);
      for (const e of entradas) {
        if (e === "0" || e === "0,0") continue;
        expect(ok(e)).toBe(gravado);
      }
      expect(formatarPreco(gravado)).toBe(`R$ ${milhar},${frac}`);
      expect(ok(precoParaCampo(gravado))).toBe(gravado);
    }
  });

  it("valores acima de 2 casas nunca passam (1000 casos)", () => {
    for (let i = 0; i < 1000; i++) {
      const e = `${1 + i},${String(100 + (i % 900)).padStart(3, "0")}`;
      expect(parsePreco(e).ok).toBe(false);
    }
  });
});

describe("formatarPreco", () => {
  it("exibe em R$ com vírgula", () => {
    expect(formatarPreco("1234.56")).toBe("R$ 1.234,56");
    expect(formatarPreco("380.00")).toBe("R$ 380,00");
  });
});
