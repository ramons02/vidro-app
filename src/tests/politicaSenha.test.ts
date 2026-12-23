import { describe, expect, it } from "vitest";
import { avaliarRegras, MAX_SENHA, senhaValida } from "@/lib/auth/politicaSenha";

function ok(nova: string, conf: string, provisoria?: string | null) {
  return avaliarRegras(nova, conf, provisoria).map((r) => r.ok);
}

describe("politicaSenha", () => {
  it("lista as quatro regras na ordem da spec", () => {
    expect(avaliarRegras("", "", "prov").map((r) => r.texto)).toEqual([
      "Pelo menos 8 caracteres",
      "Pelo menos 1 letra e 1 número",
      "Diferente da senha provisória",
      "Confirmação igual à nova senha",
    ]);
  });

  it("menos de 8 caracteres reprova o tamanho", () => {
    expect(ok("abc123", "abc123", "x")[0]).toBe(false);
    expect(ok("abcd1234", "abcd1234", "x")[0]).toBe(true);
  });

  it("exige ao menos uma letra e um número", () => {
    expect(ok("abcdefgh", "abcdefgh", "x")[1]).toBe(false);
    expect(ok("12345678", "12345678", "x")[1]).toBe(false);
    expect(ok("abcdef12", "abcdef12", "x")[1]).toBe(true);
  });

  it("compara com a provisória pelo texto exato, sem ignorar maiúsculas", () => {
    expect(ok("Provisoria1", "Provisoria1", "Provisoria1")[2]).toBe(false);
    expect(ok("provisoria1", "provisoria1", "Provisoria1")[2]).toBe(true);
  });

  it("sem provisória conhecida a regra não bloqueia (a API valida)", () => {
    expect(ok("novaSenha1", "novaSenha1", null)[2]).toBe(true);
    expect(ok("novaSenha1", "novaSenha1")[2]).toBe(true);
  });

  it("a confirmação precisa ser igual e não vazia", () => {
    expect(ok("novaSenha1", "novaSenha2", "x")[3]).toBe(false);
    expect(ok("", "", "x")[3]).toBe(false);
    expect(ok("novaSenha1", "novaSenha1", "x")[3]).toBe(true);
  });

  it("preserva espaços nas pontas", () => {
    expect(ok(" abcdef1", " abcdef1", "x")).toEqual([true, true, true, true]);
    expect(ok("abcdef1 ", "abcdef1", "x")[3]).toBe(false);
  });

  it("recusa senha acima de 128 caracteres", () => {
    expect(MAX_SENHA).toBe(128);
    const longa = "a1".repeat(65);
    expect(senhaValida(avaliarRegras(longa, longa, "x"))).toBe(false);
    const limite = "a1".repeat(64);
    expect(senhaValida(avaliarRegras(limite, limite, "x"))).toBe(true);
  });

  it("senhaValida só libera com todas as regras cumpridas", () => {
    expect(senhaValida(avaliarRegras("novaSenha1", "novaSenha1", "x"))).toBe(true);
    expect(senhaValida(avaliarRegras("novaSenha1", "", "x"))).toBe(false);
  });
});
