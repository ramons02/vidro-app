import { describe, expect, it } from "vitest";
import { FAMILIAS, resolverFamilia } from "@/lib/projeto3d/maquete";
import { CASOS } from "./casos";

describe("resolverFamilia (D2)", () => {
  it("cada caso do catálogo cai na família esperada", () => {
    for (const c of CASOS) expect(resolverFamilia(c.item), c.titulo).toBe(c.familia);
  });

  it("cobre todas as 21 famílias, sem nenhuma sem caso", () => {
    expect(FAMILIAS).toHaveLength(21);
    expect(new Set(CASOS.map((c) => c.familia))).toEqual(new Set(FAMILIAS.map((f) => f.valor)));
  });

  it("palavra-chave mais específica vence: guarda-corpo, camarão e box de canto", () => {
    const base = { tipo: "VIDRO" as const, vidro: "x", folhas: null };
    expect(resolverFamilia({ ...base, rotulo: "Guarda corpo de correr" })).toBe("guarda-corpo");
    expect(resolverFamilia({ ...base, rotulo: "Porta camarão de correr" })).toBe("porta-camarao");
    expect(resolverFamilia({ ...base, rotulo: "Box de canto de abrir" })).toBe("box-canto");
  });

  it("acentos e maiúsculas não importam", () => {
    const base = { tipo: "ESQUADRIA" as const, vidro: "x", folhas: 1 };
    expect(resolverFamilia({ ...base, rotulo: "MAXIM-AR" })).toBe("janela-maximar");
    expect(resolverFamilia({ ...base, rotulo: "Porta CAMARÃO" })).toBe("porta-camarao");
  });

  it("tipologia própria sem palavra-chave usa o modelo e as folhas", () => {
    const base = { tipo: "ESQUADRIA" as const, vidro: "x" };
    expect(resolverFamilia({ ...base, rotulo: "Modelo da casa", folhas: 2, modelo: "JANELA" })).toBe("janela-correr");
    expect(resolverFamilia({ ...base, rotulo: "Modelo da casa", folhas: 1, modelo: "JANELA" })).toBe("janela-abrir");
    expect(resolverFamilia({ ...base, rotulo: "Modelo da casa", folhas: 1, modelo: "PORTA" })).toBe("porta-abrir");
    expect(resolverFamilia({ ...base, rotulo: "Modelo da casa", folhas: 2, modelo: "BOX" })).toBe("box-frontal");
    expect(resolverFamilia({ ...base, rotulo: "Modelo da casa", folhas: 2 })).toBe("janela-correr");
  });

  it("item de vidro sem palavra-chave é vidro liso; espelho e tampo saem do nome do material", () => {
    const base = { tipo: "VIDRO" as const, folhas: null };
    expect(resolverFamilia({ ...base, rotulo: "Vidro Incolor 6mm", vidro: "Incolor 6mm" })).toBe("vidro-liso");
    expect(resolverFamilia({ ...base, rotulo: "Vidro Espelho 4mm", vidro: "Espelho 4mm" })).toBe("espelho");
    expect(resolverFamilia({ ...base, rotulo: "Vidro Tampo 10mm", vidro: "Tampo 10mm" })).toBe("tampo");
  });
});
