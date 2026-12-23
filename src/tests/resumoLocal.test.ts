import { describe, expect, it } from "vitest";
import { lerItem, limparBaseLocal } from "@/lib/offline/db";
import { gravarResumoLocal, lerResumoLocal } from "@/lib/inicio/resumoLocal";
import { RESUMO } from "./inicioApoio";

describe("resumo local (FR-012, FR-014)", () => {
  it("lê de volta o que gravou, com a data de atualização", () => {
    expect(lerResumoLocal()).toBeNull();
    gravarResumoLocal(RESUMO);
    const l = lerResumoLocal()!;
    expect(l.resumo.indicadores).toEqual(RESUMO.indicadores);
    expect(l.resumo.ultimosOrcamentos).toHaveLength(4);
    expect(l.resumo.geradoEm).toBe(RESUMO.geradoEm);
  });

  it("guarda só os campos exibidos, sem telefone nem endereço", () => {
    const suja = {
      ...RESUMO,
      email: "x@y.com",
      ultimosOrcamentos: [{ ...RESUMO.ultimosOrcamentos[0], telefone: "(31) 99999-0000", endereco: "Rua A, 1" }],
      proximosCompromissos: [{ ...RESUMO.proximosCompromissos[0], endereco: "Rua B, 2", telefone: "3199" }],
    };
    gravarResumoLocal(suja as typeof RESUMO);
    const bruto = JSON.stringify(lerItem("resumoInicio", "ultimo"));
    expect(bruto).not.toMatch(/telefone|endereco|99999|Rua A|Rua B|x@y\.com/);
    expect(bruto).toContain("Maria Exemplo");
  });

  it("é apagado ao sair", async () => {
    gravarResumoLocal(RESUMO);
    await limparBaseLocal();
    expect(lerResumoLocal()).toBeNull();
  });

  it("ignora conteúdo guardado fora do formato", async () => {
    const { gravarItem } = await import("@/lib/offline/db");
    gravarItem("resumoInicio", "ultimo", { qualquer: "coisa" });
    expect(lerResumoLocal()).toBeNull();
  });
});
