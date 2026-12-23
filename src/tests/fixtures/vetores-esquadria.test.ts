import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const aqui = resolve(__dirname, "vetores-esquadria.json");
const daApi = resolve(__dirname, "../../../../vidro-api/src/test/resources/calculo/vetores-esquadria.json");

describe("vetores de esquadria compartilhados com a API", () => {
  it("o arquivo do app existe e traz os casos V1 a V6 e V8, e os erros V7", () => {
    const v = JSON.parse(readFileSync(aqui, "utf8")) as { esquadria: { caso: string }[]; erros: { caso: string }[] };
    const casos = v.esquadria.map((c) => c.caso);
    for (const c of ["V1", "V2", "V3", "V4", "V5", "V6", "V8"]) expect(casos).toContain(c);
    expect(v.erros.map((c) => c.caso)).toContain("V7");
  });

  // A cópia da API fica num repositório irmão; sem ele (por exemplo em CI isolado) a conferência é pulada.
  it.skipIf(!existsSync(daApi))("é idêntico, byte a byte, ao arquivo da API", () => {
    const a = readFileSync(aqui, "utf8").replace(/\r\n/g, "\n");
    const b = readFileSync(daApi, "utf8").replace(/\r\n/g, "\n");
    expect(a).toBe(b);
  });
});
