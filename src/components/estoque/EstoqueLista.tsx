"use client";
import type { ItemEstoque } from "@/lib/estoque/api";
import { MSG_ESTOQUE } from "@/lib/estoque/api";
import { formatarQuantidade } from "@/lib/estoque/quantidade";

/** Texto do aviso do topo (FR-007): singular para 1 item. */
export function textoAviso(total: number): string {
  return `Atenção: ${total} ${total === 1 ? "item abaixo" : "itens abaixo"} do estoque mínimo`;
}

/** Lista do estoque: aviso do topo, busca, filtros e cada item com quantidade, mínimo e marca Baixo (HU-25). */
export default function EstoqueLista({
  itens,
  totalBaixos,
  busca,
  onBusca,
  somenteBaixos,
  onSomenteBaixos,
  mostrarInativos,
  onMostrarInativos,
  onAbrir,
}: {
  itens: ItemEstoque[];
  totalBaixos: number;
  busca: string;
  onBusca: (v: string) => void;
  somenteBaixos: boolean;
  onSomenteBaixos: (v: boolean) => void;
  mostrarInativos: boolean;
  onMostrarInativos: (v: boolean) => void;
  onAbrir: (id: number) => void;
}) {
  return (
    <>
      {totalBaixos > 0 && (
        <div className="aviso" role="status">
          {textoAviso(totalBaixos)}
        </div>
      )}
      <label htmlFor="busca-estoque" className="sr-only">
        Buscar item
      </label>
      <input
        id="busca-estoque"
        className="f busca"
        type="search"
        autoComplete="off"
        placeholder="Buscar item"
        value={busca}
        onChange={(e) => onBusca(e.target.value)}
      />
      <label className="chk interruptor">
        <input type="checkbox" checked={somenteBaixos} onChange={(e) => onSomenteBaixos(e.target.checked)} />
        Somente itens baixos
      </label>
      <label className="chk interruptor">
        <input type="checkbox" checked={mostrarInativos} onChange={(e) => onMostrarInativos(e.target.checked)} />
        Mostrar inativos
      </label>
      <div className="card">
        {itens.length === 0 ? (
          <p className="vazio">{MSG_ESTOQUE.nenhum}</p>
        ) : (
          <ul className="usuarios">
            {itens.map((i) => (
              <li key={i.id} className={`row${i.ativo ? "" : " inativo"}`}>
                <button type="button" className="grow abrir" aria-label={`Abrir ${i.nome}`} onClick={() => onAbrir(i.id)}>
                  <span className="t">{i.nome}</span>
                  <span className="d">
                    {[i.unidade, i.fornecedorNome ?? ""].filter(Boolean).join(" · ")}
                  </span>
                  <span className="d">{`Mínimo: ${formatarQuantidade(i.quantidadeMinima, i.unidade)}`}</span>
                  {(i.baixo && i.ativo) || !i.ativo ? (
                    <span className="pills">
                      {i.baixo && i.ativo && <span className="pill p-warn">Baixo</span>}
                      {!i.ativo && <span className="pill p-bad">Inativo</span>}
                    </span>
                  ) : null}
                </button>
                <span className="v">{formatarQuantidade(i.quantidade, i.unidade)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
