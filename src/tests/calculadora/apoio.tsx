import { vi } from "vitest";
import type { Material } from "@/lib/materiais/api";

export function mat(id: number, nome: string, preco: string, extra: Partial<Material> = {}): Material {
  return { id, nome, categoria: "VIDRO", unidade: "M2", preco, precoAtualizadoEm: null, ativo: true, emUso: false, ...extra };
}

export const MATERIAIS: Material[] = [
  mat(2, "Temperado incolor 8mm", "380.00"),
  mat(1, "Comum incolor 4mm", "150.00"),
  mat(3, "Espelho 4mm", "450.00"),
  mat(4, "Vidro antigo", "100.00", { ativo: false }),
  mat(5, "Dobradiça", "10.00", { categoria: "FERRAGEM", unidade: "UN" }),
  mat(6, "Perfil", "30.00", { categoria: "PERFIL", unidade: "BARRA" }),
];

export function servidorMateriais(dados: Material[] = MATERIAIS) {
  return vi.spyOn(globalThis, "fetch").mockImplementation(
    async () => new Response(JSON.stringify({ sucesso: true, mensagem: "ok", dados, erros: [] }), { status: 200 }),
  );
}
