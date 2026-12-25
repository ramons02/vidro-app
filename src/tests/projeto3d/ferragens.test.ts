import { describe, expect, it } from "vitest";
import { acharMaterial, listaDaMaquete } from "@/lib/projeto3d/ferragens";
import { montarModelo } from "@/lib/projeto3d/maquete";
import { CASOS } from "./casos";

const lista = (i: number, quantidade = 1, cortes?: Parameters<typeof listaDaMaquete>[2]) => {
  const item = { ...CASOS[i].item, quantidade };
  const m = montarModelo(item);
  return { m, itens: listaDaMaquete(m, item, cortes) };
};

describe("listaDaMaquete (FR-005)", () => {
  it("janela de 2 folhas: quantidades por peça e no item", () => {
    const { itens } = lista(0, 3);
    const q = (chave: string) => itens.find((x) => x.chave === chave)!;
    expect(q("roldana")).toMatchObject({ porPeca: 4, noItem: 12, grupo: "Ferragens", visivel: true });
    expect(q("fecho")).toMatchObject({ porPeca: 1, noItem: 3 });
    expect(q("puxador").porPeca).toBe(2);
    expect(q("marco").grupo).toBe("Perfis");
    expect(q("vidro").nome).toContain("Temperado incolor 8mm");
    expect(itens.some((x) => x.chave === "parafuso" && !x.visivel)).toBe(true);
  });

  it("para toda família, o que aparece na maquete tem a mesma quantidade na lista", () => {
    for (let i = 0; i < CASOS.length; i++) {
      const { m, itens } = lista(i, 2);
      expect(itens.length, CASOS[i].titulo).toBeGreaterThan(1);
      for (const x of itens.filter((y) => y.visivel && y.chave !== "borda")) {
        expect(m.pecas.filter((p) => p.tipo === x.chave).length, `${CASOS[i].titulo}: ${x.chave}`).toBe(x.porPeca);
        expect(x.noItem).toBe(x.porPeca * 2);
      }
    }
  });

  it("nenhuma linha traz preço, custo ou dado de cliente", () => {
    for (let i = 0; i < CASOS.length; i++) {
      for (const x of lista(i).itens) {
        expect(JSON.stringify({ ...x, busca: null })).not.toMatch(/pre[cç]o|custo|R\$|cliente|fornecedor/i);
      }
    }
  });

  it("vidro liso temperado tem botões; comum tem calços; espelho e tampo têm os seus fixadores", () => {
    expect(lista(21).itens.some((x) => x.chave === "botao")).toBe(true);
    const comum = montarModelo({ ...CASOS[21].item, vidro: "Incolor 6mm" });
    expect(comum.pecas.some((p) => p.tipo === "calco")).toBe(true);
    expect(lista(22).itens.map((x) => x.chave)).toEqual(expect.arrayContaining(["espelho", "botao", "borda", "fita"]));
    expect(lista(23).itens.some((x) => x.chave === "pe-apoio")).toBe(true);
  });

  it("com os cortes do orçamento, os perfis vêm deles", () => {
    const { itens } = lista(0, 2, [{ peca: "Marco horizontal", perfil: "Linha 25", quantidade: 4, medidaCm: "150.0" }]);
    const perfis = itens.filter((x) => x.grupo === "Perfis");
    expect(perfis).toHaveLength(1);
    expect(perfis[0]).toMatchObject({ nome: "Marco horizontal (Linha 25)", noItem: 4, medida: "150.0 cm", origem: "orcamento" });
  });
});

describe("acharMaterial (FR-007)", () => {
  const materiais = [
    { nome: "Roldana dupla de nylon", categoria: "FERRAGEM" },
    { nome: "Fecho caracol", categoria: "ACESSORIO" },
    { nome: "Vidro roldana", categoria: "VIDRO" },
    { nome: "Perfil de marco 25", categoria: "PERFIL" },
  ];
  const { itens } = lista(0);
  it("acha o material de ferragem parecido e ignora a categoria errada", () => {
    expect(acharMaterial(itens.find((x) => x.chave === "roldana")!, materiais)?.nome).toBe("Roldana dupla de nylon");
    expect(acharMaterial(itens.find((x) => x.chave === "fecho")!, materiais)?.nome).toBe("Fecho caracol");
    expect(acharMaterial(itens.find((x) => x.chave === "marco")!, materiais)?.nome).toBe("Perfil de marco 25");
    expect(acharMaterial(itens.find((x) => x.chave === "puxador")!, materiais)).toBeNull();
    expect(acharMaterial(itens.find((x) => x.chave === "vidro")!, materiais)).toBeNull();
  });
});
