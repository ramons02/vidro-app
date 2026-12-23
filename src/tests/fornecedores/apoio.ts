import { vi } from "vitest";
import * as sessao from "@/lib/auth/sessao";
import type { Fornecedor } from "@/lib/fornecedores/api";
import type { Resultado } from "@/lib/recurso";

export function forn(p: Partial<Fornecedor> = {}): Fornecedor {
  return {
    id: 1,
    nome: "Vidros Exemplo Têmpera",
    telefone: "3133334444",
    whatsapp: "31900000000",
    telefoneFormatado: "(31) 3333-4444",
    whatsappFormatado: "(31) 90000-0000",
    categorias: ["VIDRO"],
    descricao: "Têmpera e lapidação",
    prazoMedioDias: 5,
    ativo: true,
    emUso: false,
    dataHoraCriacao: "2026-12-23T10:00:00-03:00",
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
  forn({ id: 2, nome: "Zeta Ferragens", categorias: ["FERRAGEM", "ACESSORIO"], descricao: "Roldanas", prazoMedioDias: 3, whatsapp: null, whatsappFormatado: null }),
  forn({ id: 1 }),
  forn({ id: 3, nome: "Alfa Alumínio", categorias: ["ALUMINIO"], descricao: null, prazoMedioDias: 10, emUso: true }),
  forn({ id: 4, nome: "Antigo Vidros", ativo: false }),
];
