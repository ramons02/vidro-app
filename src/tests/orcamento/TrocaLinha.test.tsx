import { describe, expect, it } from "vitest";
import { calcularEsquadria, resolverParametros } from "@/lib/orcamentos/calculoEsquadria";
import { LINHAS, TIPOLOGIAS } from "./apoio";

const entrada = (linhaId: number, tipologiaId: number) => {
  const tipologia = TIPOLOGIAS.find((t) => t.id === tipologiaId)!;
  const linha = LINHAS.find((l) => l.id === linhaId)!;
  return { larguraCm: "200.0", alturaCm: "120.0", quantidade: "1", precoM2Vidro: "380.00", parametros: resolverParametros(tipologia, linha) };
};

describe("Troca de linha de uma tipologia (CA-6)", () => {
  it("Suprema 25 para Gold 30 troca trespasse, desconto e preço e recalcula o item", () => {
    const antes = calcularEsquadria(entrada(2, 7));
    const depois = calcularEsquadria(entrada(3, 7));
    if (!antes.ok || !depois.ok) throw new Error("cálculo inválido");
    expect(antes.cortes[2].medidaCm).toBe("53.0");
    expect(antes.valorItem).toBe("1668.96");
    expect(depois.cortes[2].medidaCm).toBe("53.5");
    expect(depois.cortes[3].medidaCm).toBe("115.5");
    expect(depois.cortes[2].perfil).toBe("Travessa Gold 30");
    expect(depois.perfilTotalM).toBe("19.920");
    expect(depois.valorPerfil).toBe("1035.84");
    expect(depois.valorItem).toBe("1947.84");
  });

  it("tipologia própria: com a linha dela valem os valores da tipologia; com outra linha, os da linha", () => {
    const propria = calcularEsquadria(entrada(2, 8));
    const outra = calcularEsquadria(entrada(3, 8));
    if (!propria.ok || !outra.ok) throw new Error("cálculo inválido");
    expect(propria.cortes[2].medidaCm).toBe("102.5");
    expect(outra.cortes[2].medidaCm).toBe("103.5");
  });
});
