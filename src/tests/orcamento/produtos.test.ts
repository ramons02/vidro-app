import { describe, expect, it } from "vitest";
import { itemVazio, novoRascunho, trocarTipoItem } from "@/lib/orcamentos/local";
import { pedidoDe } from "@/lib/orcamentos/pedido";
import { descricaoProduto, escolhaDeProduto, faltaProduto, MODELOS } from "@/lib/orcamentos/produtos";
import { doServidor } from "@/lib/orcamentos/servidor";
import { montarModelo, resolverFamilia } from "@/lib/projeto3d/maquete";
import { dto } from "./apoio";

const rascunho = (extra: Record<string, unknown> = {}) =>
  novoRascunho({
    clienteId: 12,
    clienteNome: "Maria",
    descricao: "Janela da sala",
    percentualInstalacao: "15",
    validadeDias: "15",
    item: { materialId: 2, larguraCm: "240,0", alturaCm: "110,0", quantidade: "1", ...extra },
  });

describe("catálogo de produtos (HU-36)", () => {
  it("tem os 11 produtos e 21 modelos com as folhas da spec", () => {
    const linhas = Object.entries(MODELOS).map(([m, v]) => `${v.produto} ${m} ${v.folhas.join(",")} ${v.padrao}`);
    expect(linhas.sort()).toEqual(
      [
        "JANELA janela-correr 2,3,4,6 2",
        "JANELA janela-maximar 1 1",
        "JANELA janela-basculante 1 1",
        "JANELA janela-pivotante 1 1",
        "JANELA janela-fixa 1 1",
        "JANELA janela-abrir 1,2 2",
        "PORTA porta-abrir 1 1",
        "PORTA porta-pivotante 1 1",
        "PORTA porta-correr 2,3,4 2",
        "PORTA porta-camarao 3,4 4",
        "BOX box-frontal 2 2",
        "BOX box-canto 3,4 3",
        "BOX box-abrir 1,2 2",
        "GUARDA_CORPO guarda-corpo 2,3,4,6 3",
        "SACADA sacada 4,6,8 6",
        "DIVISORIA divisoria 1,2,3,4 2",
        "VITRINE vitrine 1 1",
        "FACHADA fachada 1 1",
        "VIDRO_AVULSO vidro-liso 1 1",
        "ESPELHO espelho 1 1",
        "TAMPO tampo 1 1",
      ].sort(),
    );
    expect(new Set(Object.values(MODELOS).map((m) => m.produto)).size).toBe(11);
  });

  it("escolher o produto limpa o modelo, e com um só modelo já preenche", () => {
    expect(escolhaDeProduto("JANELA")).toEqual({ produto: "JANELA", modeloPeca: null, folhas: null });
    expect(escolhaDeProduto("ESPELHO")).toEqual({ produto: "ESPELHO", modeloPeca: "espelho", folhas: 1 });
  });

  it("descreve como a API", () => {
    expect(descricaoProduto("janela-correr", 4, "PRETO")).toBe("Janela de correr, 4 folhas, ferragens pretas");
    expect(descricaoProduto("porta-abrir", 1, null)).toBe("Porta de abrir, ferragens cromadas");
  });
});

describe("item com produto (HU-36)", () => {
  it("item novo nasce sem produto e não vai ao servidor até completar", () => {
    const o = rascunho();
    expect(o.itens[0].produto).toBeNull();
    expect(faltaProduto(o.itens[0])).toBe(true);
    expect(pedidoDe(o)).toBeNull();
  });

  it("completo, envia produto, modelo, folhas e cor", () => {
    const o = rascunho({ produto: "JANELA", modeloPeca: "janela-correr", folhas: 4 });
    expect(pedidoDe(o)?.itens[0]).toMatchObject({ produto: "JANELA", modeloPeca: "janela-correr", folhas: 4, corFerragem: "CROMADO" });
  });

  it("item antigo segue sem produto e sem os campos no pedido", () => {
    const o = rascunho({ produto: undefined });
    expect(faltaProduto(o.itens[0])).toBe(false);
    expect(pedidoDe(o)?.itens[0]).not.toHaveProperty("produto");
  });

  it("nulo vindo do servidor vira campo ausente", () => {
    const d = dto();
    d.itens = d.itens.map((i) => ({ ...i, produto: null, modeloPeca: null, folhas: null, corFerragem: null }));
    expect(doServidor(d).itens[0].produto).toBeUndefined();
  });

  it("trocar para esquadria apaga modelo e cor e mantém o produto", () => {
    const item = itemVazio(2, { produto: "JANELA", modeloPeca: "janela-correr", folhas: 4 });
    const esq = trocarTipoItem({ ...item, corFerragem: "PRETO" }, "ESQUADRIA");
    expect(esq).toMatchObject({ tipo: "ESQUADRIA", produto: "JANELA" });
    expect(esq.modeloPeca).toBeUndefined();
    expect(esq.corFerragem).toBeUndefined();
  });
});

describe("maquete do item com produto (HU-36)", () => {
  const base = { tipo: "VIDRO" as const, rotulo: "Vidro", vidro: "Temperado 8mm", larguraCm: 600, alturaCm: 110 };
  const vidros = (modeloPeca: string, folhas: number, larguraCm = 600) =>
    montarModelo({ ...base, larguraCm, folhas, modeloPeca }).pecas.filter((p) => p.papel === "vidro").length;

  it("o modelo escolhido vale mais que o nome", () => {
    expect(resolverFamilia({ ...base, rotulo: "Box", folhas: 4, modeloPeca: "janela-correr" })).toBe("janela-correr");
  });

  it("desenha exatamente as folhas escolhidas, mesmo em vão largo", () => {
    expect(vidros("guarda-corpo", 2)).toBe(2);
    expect(vidros("divisoria", 1)).toBe(1);
  });

  it("box de canto com 4 folhas tem um vidro a mais que com 3", () => {
    expect(vidros("box-canto", 4, 120)).toBe(vidros("box-canto", 3, 120) + 1);
  });
});
