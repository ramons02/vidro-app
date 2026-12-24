import { describe, expect, it } from "vitest";
import { montarResumo } from "@/lib/orcamentos/resumo";
import type { ItemLocal } from "@/lib/orcamentos/tipos";

const item = (id: string, largura: string, altura: string, quantidade: string, materialId: number | null = 1): ItemLocal => ({
  idLocal: id,
  tipo: "VIDRO",
  materialId,
  larguraCm: largura,
  alturaCm: altura,
  quantidade,
});
const precos: Record<number, string> = { 1: "380.00", 2: "450.00" };
const preco = (id: number | null) => (id === null ? null : (precos[id] ?? null));

describe("resumo do orçamento calculado no aparelho", () => {
  it("soma dois itens e aplica 15% de instalação (vetor O1)", () => {
    const r = montarResumo([item("a", "120,0", "190,0", "1"), item("b", "100", "100", "3", 2)], "15", preco);
    expect(r.itens[0].valor).toBe("866.40");
    expect(r.itens[1].valor).toBe("1350.00");
    expect(r.totais).toEqual({
      areaTotal: "5.2800",
      areaTotalExibicao: "5.28",
      valorItens: "2216.40",
      instalacao: "332.46",
      desconto: "0.00",
      total: "2548.86",
    });
  });

  it("ignora item incompleto no resumo e aponta o erro de cada campo", () => {
    const r = montarResumo([item("a", "120", "190", "1"), item("b", "", "50", "0")], "15", preco);
    expect(r.itens[1].valor).toBeNull();
    expect(r.itens[1].erros).toEqual({ largura: "Informe a largura.", quantidade: "Informe a quantidade." });
    expect(r.totais.valorItens).toBe("866.40");
  });

  it("item sem preço conhecido não entra no resumo", () => {
    const r = montarResumo([item("a", "120", "190", "1", 99)], "15", preco);
    expect(r.itens[0].valor).toBeNull();
    expect(r.totais.total).toBe("0.00");
  });

  it("percentual inválido usa 0% e marca o erro", () => {
    const r = montarResumo([item("a", "120", "190", "1")], "abc", preco);
    expect(r.percentualValido).toBe(false);
    expect(r.totais.instalacao).toBe("0.00");
  });

  it("completo diz se todos os itens estão prontos para enviar", () => {
    expect(montarResumo([item("a", "120", "190", "1")], "15", preco).completo).toBe(true);
    expect(montarResumo([item("a", "120", "", "1")], "15", preco).completo).toBe(false);
    expect(montarResumo([item("a", "120", "190", "1", null)], "15", preco).completo).toBe(false);
  });
});
