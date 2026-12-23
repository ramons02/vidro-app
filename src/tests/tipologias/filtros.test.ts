import { describe, expect, it, vi } from "vitest";
import { FILTROS, filtrarTipologias } from "@/lib/tipologias/filtros";
import { AMOSTRA, tip } from "./apoio";

describe("filtros da biblioteca", () => {
  it("tem Todas, Minhas e as três categorias, nessa ordem", () => {
    expect(FILTROS.map((f) => f.rotulo)).toEqual(["Todas", "Minhas", "Vidro temperado", "Vidro comum", "Alumínio"]);
  });

  it("Todas mantém a ordem recebida", () => {
    expect(filtrarTipologias(AMOSTRA, "TODAS").map((t) => t.id)).toEqual(AMOSTRA.map((t) => t.id));
  });

  it("filtra por categoria", () => {
    expect(filtrarTipologias(AMOSTRA, "VIDRO_TEMPERADO")).toHaveLength(6);
    expect(filtrarTipologias(AMOSTRA, "VIDRO_COMUM")).toHaveLength(2);
    expect(filtrarTipologias(AMOSTRA, "ALUMINIO")).toHaveLength(4);
  });

  it("Minhas traz só as próprias e é vazio sem nenhuma", () => {
    expect(filtrarTipologias(AMOSTRA, "MINHAS")).toEqual([]);
    const lista = [tip(20, "Minha janela", { propria: true }), ...AMOSTRA];
    expect(filtrarTipologias(lista, "MINHAS").map((t) => t.id)).toEqual([20]);
  });

  it("não mostra inativas", () => {
    const lista = [tip(30, "Antiga", { ativo: false }), ...AMOSTRA];
    expect(filtrarTipologias(lista, "TODAS")).toHaveLength(12);
  });

  it("não faz chamada de rede", () => {
    const f = vi.spyOn(globalThis, "fetch");
    filtrarTipologias(AMOSTRA, "ALUMINIO");
    expect(f).not.toHaveBeenCalled();
    f.mockRestore();
  });
});
