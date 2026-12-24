import { vi } from "vitest";
import * as sessao from "@/lib/auth/sessao";
import type { ItemEstoque, Movimento } from "@/lib/estoque/api";
import type { Resultado } from "@/lib/recurso";

export function item(p: Partial<ItemEstoque> = {}): ItemEstoque {
  return {
    id: 1,
    materialId: 10,
    nome: "Perfil travessa Suprema 25 (6 m)",
    unidade: "barra",
    fornecedorNome: "Fornecedor Exemplo",
    quantidade: "4.000",
    quantidadeMinima: "6.000",
    baixo: true,
    ativo: true,
    ...p,
  };
}

export function mov(p: Partial<Movimento> = {}): Movimento {
  return {
    id: 7,
    tipo: "SAIDA",
    quantidade: "2.000",
    saldoApos: "4.000",
    dataMovimento: "2026-12-23",
    observacao: "Obra exemplo",
    criadoEm: "2026-12-23T10:15:00-03:00",
    ...p,
  };
}

export function ok<T>(dados: T, mensagem = "ok"): Resultado<T> {
  return { ok: true, dados, mensagem };
}

export function preparar() {
  vi.restoreAllMocks();
  sessao.reiniciarParaTeste();
  vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(true);
}

export const LISTA = [
  item({ id: 2, nome: "Vidro incolor 8 mm", unidade: "m²", quantidade: "12.500", quantidadeMinima: "5.000", baixo: false, fornecedorNome: null, materialId: 11 }),
  item({ id: 1 }),
  item({ id: 3, nome: "Silicone neutro", unidade: "un", quantidade: "20.000", quantidadeMinima: "0.000", baixo: false, materialId: 12 }),
  item({ id: 4, nome: "Roldana antiga", unidade: "un", quantidade: "1.000", quantidadeMinima: "2.000", baixo: true, ativo: false, materialId: 13 }),
];
