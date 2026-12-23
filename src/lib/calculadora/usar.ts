export type DadosUsar = { larguraCm: string; alturaCm: string; quantidade: string; materialId: number };

/**
 * Endereço do novo orçamento com o item de vidro: `?largura=120.0&altura=190.0&quantidade=1&material=1`.
 * Os valores já vêm validados (decimais com ponto e 1 casa). Funciona sem conexão: o rascunho local
 * é criado pela tela de orçamento (HU-11 e HU-22), que lê estes parâmetros.
 */
export function enderecoUsarCalculo(d: DadosUsar): string {
  const p = new URLSearchParams({
    largura: d.larguraCm,
    altura: d.alturaCm,
    quantidade: d.quantidade,
    material: String(d.materialId),
  });
  return `/sistema/orcamentos/novo?${p.toString()}`;
}
