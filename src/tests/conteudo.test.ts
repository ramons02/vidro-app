import { describe, expect, it } from "vitest";
import { conteudo, todosOsTextos } from "@/config/conteudo";

const TERMOS_PROIBIDOS = [
  "multiempresa",
  "para outras empresas",
  "para a sua empresa",
  "sua vidraçaria",
  "sistema de gestão",
  "software",
  "saas",
  "planos",
  "teste grátis",
  "cadastre sua empresa",
];

const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{FE0F}]/u;

describe("conteúdo do site (HU-24)", () => {
  it("traz o slogan exato como título do banner", () => {
    expect(conteudo.slogan).toBe("Tudo em vidros em um só lugar");
  });

  it("não usa termos que sugiram produto para outras empresas", () => {
    const texto = todosOsTextos().join(" \n ").toLowerCase();
    for (const termo of TERMOS_PROIBIDOS) {
      expect(texto, `termo proibido: ${termo}`).not.toContain(termo);
    }
  });

  it("não tem emoji, travessão nem dois hifens em texto corrido", () => {
    for (const t of todosOsTextos()) {
      expect(EMOJI.test(t), t).toBe(false);
      expect(t).not.toMatch(/[\u2013\u2014]/);
      expect(t).not.toContain("--");
    }
  });

  it("tem textos não vazios", () => {
    expect(todosOsTextos().length).toBeGreaterThan(10);
    for (const t of todosOsTextos()) expect(t.trim()).not.toBe("");
  });
});
