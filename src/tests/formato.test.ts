import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import Financeiro from "@/components/financeiro/Financeiro";
import * as sessao from "@/lib/auth/sessao";
import { dataBr, ehNegativo, hojeSaoPaulo, intervalo, lerValor, margem, mesBr, moeda, moedaComSinal } from "@/lib/financeiro/formato";
import { servidorFalso } from "./orcamento/apoio";
import { OBRAS, resumo } from "./financeiroApoio";

describe("moeda e margem pt-BR (FR-013)", () => {
  it("formata com vírgula decimal e milhar", () => {
    expect(moeda("38450.00")).toBe("R$ 38.450,00");
    expect(moeda("0.5")).toBe("R$ 0,50");
    expect(moeda("99999999.99")).toBe("R$ 99.999.999,99");
  });
  it("prejuízo leva sinal negativo e lucro positivo leva sinal de mais", () => {
    expect(moeda("-150.00")).toBe("-R$ 150,00");
    expect(moedaComSinal("-150.00")).toBe("-R$ 150,00");
    expect(moedaComSinal("5300.00")).toBe("+R$ 5.300,00");
    expect(moedaComSinal("0.00")).toBe("R$ 0,00");
    expect(ehNegativo("-150.00")).toBe(true);
    expect(ehNegativo("0.00")).toBe(false);
    expect(ehNegativo("16550.00")).toBe(false);
  });
  it("margem com 1 casa, negativa quando há prejuízo e traço sem receitas", () => {
    expect(margem("43.0")).toBe("43,0%");
    expect(margem("-12.5")).toBe("-12,5%");
    expect(margem(null)).toBe("-");
  });
  it("datas dd/mm/aaaa e meses por extenso curto", () => {
    expect(dataBr("2026-12-23")).toBe("23/12/2026");
    expect(dataBr(null)).toBe("");
    expect(mesBr("2026-12")).toBe("Dez/2026");
    expect(mesBr("2026-07")).toBe("Jul/2026");
  });
  it("hoje usa o fuso de São Paulo", () => {
    expect(hojeSaoPaulo(new Date("2026-12-24T01:30:00Z"))).toBe("2026-12-23");
    expect(hojeSaoPaulo(new Date("2026-12-24T03:30:00Z"))).toBe("2026-12-24");
  });
});

describe("períodos do seletor (FR-001)", () => {
  const hoje = "2026-12-23";
  it("este mês, mês anterior, últimos 90 dias e ano atual", () => {
    expect(intervalo("ESTE_MES", hoje)).toEqual({ de: "2026-12-01", ate: "2026-12-31" });
    expect(intervalo("MES_ANTERIOR", hoje)).toEqual({ de: "2026-11-01", ate: "2026-11-30" });
    expect(intervalo("ULTIMOS_90", hoje)).toEqual({ de: "2026-09-25", ate: "2026-12-23" });
    expect(intervalo("ANO_ATUAL", hoje)).toEqual({ de: "2026-01-01", ate: "2026-12-31" });
  });
  it("mês anterior em janeiro volta para dezembro do ano anterior", () => {
    expect(intervalo("MES_ANTERIOR", "2027-01-10")).toEqual({ de: "2026-12-01", ate: "2026-12-31" });
  });
});

describe("valor digitado (FR-004)", () => {
  it("converte vírgula e milhar para ponto decimal", () => {
    expect(lerValor("1.850,50")).toEqual({ ok: true, valor: "1850.50" });
    expect(lerValor("925")).toEqual({ ok: true, valor: "925.00" });
    expect(lerValor("99.999.999,99")).toEqual({ ok: true, valor: "99999999.99" });
  });
  it("recusa zero, negativo, 3 casas, acima do limite e texto", () => {
    for (const v of ["0", "0,00", "-5", "1,234", "100.000.000,00", "abc", ""]) {
      expect(lerValor(v)).toEqual({ ok: false, mensagem: "Informe um valor válido, com até 2 casas decimais." });
    }
  });
});

describe("prejuízo em vermelho na lista Lucro por obra (CA-4)", () => {
  beforeEach(() => vi.spyOn(sessao, "obterToken").mockReturnValue("jwt"));
  afterEach(() => vi.restoreAllMocks());

  it("pinta o prejuízo com a classe de vermelho e mostra o sinal", async () => {
    servidorFalso({
      rotas: [
        { metodo: "GET", caminho: /financeiro\/resumo$/, responder: () => ({ status: 200, corpo: { dados: resumo() } }) },
        { metodo: "GET", caminho: /financeiro\/obras$/, responder: () => ({ status: 200, corpo: { dados: OBRAS } }) },
      ],
    });
    render(createElement(Financeiro));
    const prejuizo = await screen.findByText("-R$ 150,00");
    expect(prejuizo).toHaveClass("neg");
    expect(screen.getByText("+R$ 5.300,00")).toHaveClass("pos");
    expect(screen.getByText("+R$ 5.300,00")).not.toHaveClass("neg");
  });
});
