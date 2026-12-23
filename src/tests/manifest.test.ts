import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";

const PUBLIC = join(process.cwd(), "public");

describe("manifesto do PWA", () => {
  const m = manifest();

  it("nome Arte Vidros, abertura em /sistema e tela cheia (FR-001)", () => {
    expect(m.name).toBe("Arte Vidros");
    expect(m.short_name).toBe("Arte Vidros");
    expect(m.start_url).toBe("/sistema");
    expect(m.display).toBe("standalone");
    expect(m.lang).toBe("pt-BR");
  });

  it("cor de tema índigo #100072", () => {
    expect(m.theme_color).toBe("#100072");
  });

  it("ícones de 192, 512 e maskable existem e têm o tamanho declarado", () => {
    const icones = m.icons ?? [];
    for (const tamanho of ["192x192", "512x512"]) {
      expect(icones.some((i) => i.sizes === tamanho && (i.purpose ?? "any") === "any")).toBe(true);
      expect(icones.some((i) => i.sizes === tamanho && i.purpose === "maskable")).toBe(true);
    }
    for (const i of icones) {
      const arquivo = join(PUBLIC, i.src);
      expect(existsSync(arquivo)).toBe(true);
      const png = readFileSync(arquivo);
      const largura = png.readUInt32BE(16);
      expect(`${largura}x${largura}`).toBe(i.sizes);
    }
  });
});
