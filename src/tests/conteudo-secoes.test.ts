import { describe, expect, it } from "vitest";
import { conteudo } from "@/config/conteudo";

describe("seções do conteúdo (HU-24)", () => {
  it("tem os seis serviços previstos, na ordem", () => {
    expect(conteudo.servicos.itens.map((s) => s.titulo)).toEqual([
      "Box de banheiro",
      "Portas e divisórias",
      "Janelas e esquadrias de alumínio",
      "Sacadas e envidraçamentos",
      "Guarda-corpos",
      "Espelhos e vidro comum",
    ]);
    for (const s of conteudo.servicos.itens) expect(s.descricao.length).toBeGreaterThan(10);
  });

  it("tem os três passos de atendimento", () => {
    expect(conteudo.atendimento.passos.map((p) => p.titulo)).toEqual([
      "Visita e medição",
      "Orçamento claro",
      "Produção e instalação",
    ]);
  });

  it("descreve as esquadrias com meia esquadria (45°) e três benefícios", () => {
    expect(conteudo.esquadrias.titulo).toBe("Esquadrias de alumínio sob medida");
    expect(conteudo.esquadrias.texto).toContain("meia esquadria (45°)");
    expect(conteudo.esquadrias.beneficios).toHaveLength(3);
  });

  it("tem a chamada da área da equipe e a etiqueta do banner", () => {
    expect(conteudo.equipe.titulo).toBe("Área da equipe");
    expect(conteudo.banner.etiqueta).toBe("Vidraçaria e esquadrias de alumínio");
    expect(conteudo.banner.apoio).toMatch(/box, portas, janelas, sacadas, guarda-corpos e espelhos/i);
  });
});
