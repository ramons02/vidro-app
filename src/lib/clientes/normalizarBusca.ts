/** Minúsculas, sem acento e com espaços únicos e sem sobra nas pontas: a mesma regra da API. */
export function normalizarBusca(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export type ComNomeETelefone = { nome: string; telefone?: string | null };

/**
 * Filtra por parte do nome (sem acento nem caixa) e por parte do telefone, ignorando a máscara.
 * O telefone só entra quando o termo tem dígitos, como na API.
 */
export function filtrarClientes<T extends ComNomeETelefone>(lista: T[], busca: string): T[] {
  const termo = normalizarBusca(busca);
  if (!termo) return lista;
  const digitos = termo.replace(/\D/g, "");
  return lista.filter(
    (c) =>
      normalizarBusca(c.nome).includes(termo) ||
      (digitos !== "" && (c.telefone ?? "").includes(digitos)),
  );
}

/** Ordem alfabética sem acento nem caixa, como a lista da API. */
export function ordenarPorNome<T extends { nome: string }>(lista: T[]): T[] {
  return [...lista].sort((a, b) => {
    const x = normalizarBusca(a.nome);
    const y = normalizarBusca(b.nome);
    return x < y ? -1 : x > y ? 1 : 0;
  });
}
