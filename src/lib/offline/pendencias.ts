import { definirRascunhosPendentes } from "@/lib/auth/sessao";
import { lerItem } from "./db";

/** Quantos itens ainda não chegaram ao servidor: rascunhos alterados e clientes novos feitos sem conexão. */
export function contarPendencias(): number {
  const rascunhos = lerItem<{ sincronizado: boolean }[]>("orcamentos", "lista") ?? [];
  const clientes = lerItem<{ clientes: { pendente?: boolean }[] }>("clientes", "lista")?.clientes ?? [];
  return rascunhos.filter((o) => !o.sincronizado).length + clientes.filter((c) => c.pendente).length;
}

/** Atualiza o contador usado no aviso ao sair (HU-01, HU-11, HU-22). */
export function atualizarPendencias() {
  definirRascunhosPendentes(contarPendencias());
}
