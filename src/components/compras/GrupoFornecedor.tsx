import { moedaCompra, quantidadeCompra } from "@/lib/compras/formato";
import { MSG_COMPRAS, type GrupoCompra } from "@/lib/compras/tipos";

/** Um fornecedor (ou "Sem fornecedor") com suas linhas e o total (CA-1, CA-4). Em coluna única, sem tabela, para caber em 320 px. */
export default function GrupoFornecedor({ grupo, abaterEstoque }: { grupo: GrupoCompra; abaterEstoque: boolean }) {
  return (
    <section className="card compras-grupo" aria-label={grupo.fornecedorNome}>
      <h3>{grupo.fornecedorNome}</h3>
      <ul className="compras-itens">
        {grupo.itens.map((i, n) => (
          <li key={`${i.materialId}-${n}`} className="compras-item">
            <span className="t">{i.nome}</span>
            {!i.cadastrado && <span className="pill p-bad">{MSG_COMPRAS.naoCadastrado}</span>}
            <span className="compras-qtd">
              {abaterEstoque ? (
                <>
                  <span>{`Necessário: ${quantidadeCompra(i.necessario, i.unidade)} ${i.unidade}`}</span>
                  <span>{`Em estoque: ${quantidadeCompra(i.emEstoque, i.unidade)} ${i.unidade}`}</span>
                  <strong>{`A comprar: ${quantidadeCompra(i.aComprar, i.unidade)} ${i.unidade}`}</strong>
                </>
              ) : (
                <strong>{`Quantidade: ${quantidadeCompra(i.aComprar, i.unidade)} ${i.unidade}`}</strong>
              )}
            </span>
            <span className="compras-valor">
              <span>{`Preço unitário: ${moedaCompra(i.precoUnitario)}`}</span>
              <strong>{`Subtotal: ${moedaCompra(i.subtotal)}`}</strong>
            </span>
          </li>
        ))}
      </ul>
      <p className="compras-total">{`Total do fornecedor: ${moedaCompra(grupo.total)}`}</p>
    </section>
  );
}
