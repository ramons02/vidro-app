import { afterEach, describe, expect, it, vi } from "vitest";
import { ALFABETO, gerarSenhaProvisoria } from "@/lib/usuarios/geradorSenha";

afterEach(() => vi.restoreAllMocks());

describe("geradorSenha", () => {
  it("gera 10 caracteres do alfabeto sem ambíguos, com letra e número", () => {
    for (let i = 0; i < 300; i++) {
      const s = gerarSenhaProvisoria();
      expect(s).toHaveLength(10);
      expect([...s].every((c) => ALFABETO.includes(c))).toBe(true);
      expect(s).toMatch(/[A-Za-z]/);
      expect(s).toMatch(/\d/);
      expect(s).not.toMatch(/[IOl01]/);
    }
  });

  it("usa crypto.getRandomValues e nunca Math.random", () => {
    const cripto = vi.spyOn(globalThis.crypto, "getRandomValues");
    const aleatorio = vi.spyOn(Math, "random");
    gerarSenhaProvisoria();
    expect(cripto).toHaveBeenCalled();
    expect(aleatorio).not.toHaveBeenCalled();
  });

  it("descarta a senha sem número e tenta de novo", () => {
    // Primeiro sorteio só com letras (índice 0), depois sorteio normal.
    let chamadas = 0;
    vi.spyOn(globalThis.crypto, "getRandomValues").mockImplementation(<T extends ArrayBufferView | null>(a: T): T => {
      const v = a as unknown as Uint8Array;
      v[0] = chamadas++ < 10 ? 0 : 60 + (chamadas % 100);
      return a;
    });
    const s = gerarSenhaProvisoria();
    expect(s).toMatch(/\d/);
    expect(s).toMatch(/[A-Za-z]/);
  });
});
