/** Endereço de "Usar": a tela de novo orçamento (HU-11 e HU-12) lê o parâmetro `tipologia`. */
export function enderecoUsar(id: number): string {
  return `/sistema/orcamentos/novo?tipologia=${encodeURIComponent(String(id))}`;
}

/**
 * Devolve a ação do botão "Usar". Toque duplo abre um único orçamento novo: depois do primeiro toque
 * os seguintes são ignorados. Sem conexão o destino é o mesmo; o rascunho local é criado pela tela
 * de orçamento (HU-11 e HU-22), que lê o parâmetro.
 */
export function criarUsar(navegar: (endereco: string) => void): (id: number) => void {
  let usado = false;
  return (id) => {
    if (usado) return;
    usado = true;
    navegar(enderecoUsar(id));
  };
}
