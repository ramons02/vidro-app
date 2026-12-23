import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const arquivos = ["src/lib/orcamentos/calculo.ts", "src/lib/esquadria/listaCorte.ts", "src/lib/calculadora/entrada.ts"];

describe("varredura: nenhum cálculo de medida, área ou valor usa ponto flutuante", () => {
  it.each(arquivos)("%s", (arq) => {
    const fonte = readFileSync(resolve(__dirname, "../..", arq), "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/.*$/gm, "");
    expect(fonte).not.toMatch(/\bNumber\(/);
    expect(fonte).not.toMatch(/parseFloat|parseInt\([^)]*\)\s*[*/]/);
    expect(fonte).not.toMatch(/Math\.(round|floor|ceil|trunc)/);
  });
});
