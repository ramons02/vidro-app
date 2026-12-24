import { vi } from "vitest";
import * as sessao from "@/lib/auth/sessao";
import type { ListaCompras } from "@/lib/compras/tipos";
import type { Resultado } from "@/lib/recurso";

export function ok<T>(dados: T, mensagem = "ok"): Resultado<T> {
  return { ok: true, dados, mensagem };
}

export function falha(mensagem: string, tipo: "recusada" | "rede" | "erro" = "erro"): Resultado<never> {
  return { ok: false, tipo, mensagem, erros: [] };
}

export function preparar() {
  vi.restoreAllMocks();
  sessao.reiniciarParaTeste();
  vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(true);
}

export const APROVADOS = [
  { id: 144, numeroFormatado: "#0144" },
  { id: 150, numeroFormatado: "#0150" },
];

/** Lista do contrato: alumínio de um fornecedor, vidro de outro e um grupo sem fornecedor. */
export function lista(abaterEstoque = true): ListaCompras {
  const comEstoque = abaterEstoque;
  return {
    orcamentoId: 144,
    numero: "0144",
    abaterEstoque,
    grupos: [
      {
        fornecedorId: 3,
        fornecedorNome: "Fornecedor Exemplo de Alumínio",
        itens: [
          { materialId: 21, nome: "Perfil marco Suprema 25 (6 m)", unidade: "barra", necessario: "5", emEstoque: comEstoque ? "2" : "0", aComprar: comEstoque ? "3" : "5", precoUnitario: "180", subtotal: comEstoque ? "540" : "900", cadastrado: true },
        ],
        total: comEstoque ? "540" : "900",
      },
      {
        fornecedorId: 4,
        fornecedorNome: "Vidraçaria Exemplo",
        itens: [
          { materialId: 30, nome: "Vidro incolor 8 mm", unidade: "m²", necessario: "7.5", emEstoque: "0", aComprar: "7.5", precoUnitario: "150", subtotal: "1125", cadastrado: true },
        ],
        total: "1125",
      },
      {
        fornecedorId: null,
        fornecedorNome: "Sem fornecedor",
        itens: [
          { materialId: 0, nome: "Perfil sem cadastro", unidade: "barra", necessario: "1", emEstoque: "0", aComprar: "1", precoUnitario: "0", subtotal: "0", cadastrado: false },
        ],
        total: "0",
      },
    ],
    totalGeral: comEstoque ? "1665" : "2025",
    avisos: ["1 material sem fornecedor.", ...(comEstoque ? ["Estoque não é reservado entre orçamentos."] : [])],
  };
}
