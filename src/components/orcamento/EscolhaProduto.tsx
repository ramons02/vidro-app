"use client";
import { useId } from "react";
import { COR_PADRAO, CORES_FERRAGEM, escolhaDeModelo, escolhaDeProduto, MODELOS, modelosDe, PRODUTOS, type Produto, ehModelo } from "@/lib/orcamentos/produtos";
import type { ItemLocal } from "@/lib/orcamentos/tipos";
import { rotuloDaFamilia } from "@/lib/projeto3d/maquete/familia";

type Props = {
  item: ItemLocal;
  somenteLeitura: boolean;
  onAlterar: (parcial: Partial<ItemLocal>) => void;
};

/** Primeiro passo do item (HU-36): o que está sendo orçado. Item antigo pode ficar sem produto. */
export function EscolhaProduto({
  item,
  produto,
  podeLimpar,
  somenteLeitura,
  onAlterar,
}: Props & { /** Produto mostrado; na esquadria reaberta vem da tipologia. */ produto: string | null | undefined; podeLimpar: boolean }) {
  const id = useId();
  if (somenteLeitura && !produto) return null;
  const opcional = item.produto === undefined || item.produtoOpcional === true;

  function escolher(valor: string) {
    if (valor === "") {
      return onAlterar(
        opcional
          ? { produto: undefined, modeloPeca: undefined, folhas: undefined, corFerragem: undefined }
          : { produto: null, modeloPeca: null, folhas: null },
      );
    }
    onAlterar({ ...escolhaDeProduto(valor as Produto), ...(item.produto === undefined ? { produtoOpcional: true } : {}) });
  }

  return (
    <div className="campo">
      <label htmlFor={`${id}-produto`}>{opcional ? "Produto (opcional)" : "Produto"}</label>
      <select id={`${id}-produto`} className="f" value={produto ?? ""} disabled={somenteLeitura} onChange={(e) => escolher(e.target.value)}>
        {(!produto || (opcional && podeLimpar)) && <option value="">{opcional ? "Sem produto" : "Escolha o produto"}</option>}
        {PRODUTOS.map((p) => (
          <option key={p.codigo} value={p.codigo}>
            {p.rotulo}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Passos do item de vidro depois do produto: modelo, folhas e cor das ferragens. */
export function EscolhaModelo({ item, somenteLeitura, onAlterar }: Props) {
  const id = useId();
  if (!item.produto) return null;
  const modelos = modelosDe(item.produto);
  const folhas = ehModelo(item.modeloPeca) ? MODELOS[item.modeloPeca].folhas : [];
  return (
    <>
      <div className="campo">
        <label htmlFor={`${id}-modelo`}>Modelo</label>
        <select
          id={`${id}-modelo`}
          className="f"
          value={item.modeloPeca ?? ""}
          disabled={somenteLeitura}
          onChange={(e) => onAlterar(escolhaDeModelo(e.target.value))}
        >
          {!item.modeloPeca && <option value="">Escolha o modelo</option>}
          {modelos.map((m) => (
            <option key={m} value={m}>
              {rotuloDaFamilia(m)}
            </option>
          ))}
        </select>
      </div>
      {item.modeloPeca && (
        <div className="grid2">
          <div className="campo">
            <label htmlFor={`${id}-folhas`}>Folhas</label>
            <select
              id={`${id}-folhas`}
              className="f"
              value={item.folhas ?? ""}
              disabled={somenteLeitura}
              onChange={(e) => onAlterar({ folhas: Number(e.target.value) })}
            >
              {folhas.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
          <div className="campo">
            <label htmlFor={`${id}-ferragem`}>Cor das ferragens</label>
            <select
              id={`${id}-ferragem`}
              className="f"
              value={item.corFerragem ?? COR_PADRAO}
              disabled={somenteLeitura}
              onChange={(e) => onAlterar({ corFerragem: e.target.value })}
            >
              {CORES_FERRAGEM.map((c) => (
                <option key={c.codigo} value={c.codigo}>
                  {c.rotulo}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
    </>
  );
}
