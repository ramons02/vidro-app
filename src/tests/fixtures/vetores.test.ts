import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const aqui = resolve(__dirname, "vetores-calculo.json");
const daApi = resolve(__dirname, "../../../../vidro-api/src/test/resources/calculo/vetores-calculo.json");

describe("vetores de cálculo compartilhados com a API", () => {
  it("o arquivo do app existe e traz os casos de vidro C1 a C9", () => {
    const v = JSON.parse(readFileSync(aqui, "utf8")) as { vidro: { caso: string }[] };
    const casos = v.vidro.map((c) => c.caso);
    for (let i = 1; i <= 9; i++) expect(casos).toContain(`C${i}`);
  });

  // A cópia da API fica num repositório irmão; sem ele (por exemplo em CI isolado) a conferência é pulada.
  it.skipIf(!existsSync(daApi))("é idêntico, byte a byte, ao arquivo da API", () => {
    const a = readFileSync(aqui, "utf8").replace(/\r\n/g, "\n");
    const b = readFileSync(daApi, "utf8").replace(/\r\n/g, "\n");
    expect(a).toBe(b);
  });
});
