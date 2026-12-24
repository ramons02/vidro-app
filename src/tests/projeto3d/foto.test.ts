import { describe, expect, it } from "vitest";
import { conferirArquivo, conferirReduzida, dimensoesReduzidas, LADO_MAX_PX, LIMITE_BYTES, MSG_FOTO } from "@/lib/projeto3d/foto";

const arq = (type: string, size: number) => ({ type, size });

describe("conferência da foto no aparelho (FR-008)", () => {
  it("aceita JPG e PNG", () => {
    expect(conferirArquivo(arq("image/jpeg", 3_000_000))).toBeNull();
    expect(conferirArquivo(arq("image/png", 3_000_000))).toBeNull();
  });

  it("recusa outro tipo, arquivo vazio e arquivo grande demais para reduzir", () => {
    expect(conferirArquivo(arq("image/gif", 1000))).toBe(MSG_FOTO);
    expect(conferirArquivo(arq("application/pdf", 1000))).toBe(MSG_FOTO);
    expect(conferirArquivo(arq("image/png", 0))).toBe(MSG_FOTO);
    expect(conferirArquivo(arq("image/jpeg", 60 * 1024 * 1024))).toBe(MSG_FOTO);
  });

  it("depois de reduzida, o limite é 2 MB", () => {
    expect(conferirReduzida(arq("image/jpeg", LIMITE_BYTES))).toBeNull();
    expect(conferirReduzida(arq("image/jpeg", LIMITE_BYTES + 1))).toBe(MSG_FOTO);
  });

  it("a mensagem é a da especificação", () => {
    expect(MSG_FOTO).toBe("Envie uma foto JPG ou PNG de até 2 MB.");
  });
});

describe("dimensoesReduzidas", () => {
  it("limita o maior lado a 1600 px mantendo a proporção", () => {
    expect(dimensoesReduzidas(4000, 3000)).toEqual({ largura: LADO_MAX_PX, altura: 1200 });
    expect(dimensoesReduzidas(3000, 4000)).toEqual({ largura: 1200, altura: LADO_MAX_PX });
  });

  it("não amplia foto pequena", () => {
    expect(dimensoesReduzidas(800, 600)).toEqual({ largura: 800, altura: 600 });
  });
});
