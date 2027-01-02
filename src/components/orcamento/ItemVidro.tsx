"use client";
import { useId, useState } from "react";
import { arredondarCampoMedida } from "@/lib/calculadora/entrada";
import { formatarDecimal, formatarMoeda, limitarEntradaDecimal } from "@/lib/decimal";
import { MSG_ORC } from "@/lib/orcamentos/entrada";
import type { ErrosItem } from "@/lib/orcamentos/resumo";
import type { ItemLocal, TipoItem } from "@/lib/orcamentos/tipos";
import type { Material } from "@/lib/materiais/api";
import DesenhoPeca from "./DesenhoPeca";

type Campo = "largura" | "altura" | "quantidade";

type Props = {
  indice: number;
  item: ItemLocal;
  /** Vidros ativos para escolher. */
  vidros: Material[];
  /** Material do item, mesmo inativo, para mostrar o nome e o aviso. */
  material: Material | null;
  erros: ErrosItem;
  area: string | null;
  valor: string | null;
  podeRemover: boolean;
  somenteLeitura: boolean;
  onAlterar: (parcial: Partial<ItemLocal>) => void;
  onRemover: () => void;
  /** Troca entre vidro e esquadria de alumínio (HU-12). Sem ele, o tipo fica fixo. */
  onTipo?: (tipo: TipoItem) => void;
  /** Escolha do produto, antes do tipo do item (HU-36). */
  antes?: React.ReactNode;
  /** Maquete 3D do item em edição (HU-36). */
  maquete?: React.ReactNode;
  /** Chamado quando a pessoa mexe neste item. */
  onAtivar?: () => void;
  /** Campos extras do tipo, logo depois do tipo do item (esquadria: tipologia, linha e cor). */
  topo?: React.ReactNode;
  /** Conteúdo depois do valor do item (esquadria: lista de corte e rodapé). */
  rodape?: React.ReactNode;
  /** Aviso sobre o vão, por exemplo altura menor que o desconto da linha. */
  avisoVao?: string;
};

/** Item de vidro: tipo, largura, altura e quantidade, com desenho proporcional e valor do item. */
export default function ItemVidro({
  indice,
  item,
  vidros,
  material,
  erros,
  area,
  valor,
  podeRemover,
  somenteLeitura,
  onAlterar,
  onRemover,
  onTipo,
  antes,
  maquete,
  onAtivar,
  topo,
  rodape,
  avisoVao,
}: Props) {
  const id = useId();
  const [tocados, setTocados] = useState<Partial<Record<Campo, boolean>>>({});
  const tocar = (c: Campo) => setTocados((t) => ({ ...t, [c]: true }));
  const erro = (c: Campo) => (tocados[c] ? erros[c] : undefined);
  const liga = (c: Campo) => ({
    "aria-invalid": erro(c) ? (true as const) : undefined,
    "aria-describedby": erro(c) ? `${id}-${c}-erro` : undefined,
  });
  const mensagem = (c: Campo) =>
    erro(c) && (
      <p className="campo-erro" id={`${id}-${c}-erro`} role="alert">
        {erro(c)}
      </p>
    );
  const inativo = material !== null && !material.ativo;
  const opcoes = inativo && material ? [material, ...vidros] : vidros;

  return (
    <section className="card item-orc" aria-label={`Item ${indice + 1}`} onFocus={onAtivar} onPointerDown={onAtivar}>
      <div className="item-topo">
        <h3>Item {indice + 1}</h3>
        {podeRemover && !somenteLeitura && (
          <button type="button" className="lnk ruim" onClick={onRemover}>
            Remover
          </button>
        )}
      </div>
      {antes}
      <div className="campo">
        <label htmlFor={`${id}-tipo`}>Tipo do item</label>
        <select
          id={`${id}-tipo`}
          className="f"
          value={item.tipo}
          disabled={somenteLeitura || !onTipo}
          onChange={(e) => onTipo?.(e.target.value as TipoItem)}
        >
          <option value="VIDRO">Vidro</option>
          <option value="ESQUADRIA">Esquadria de alumínio</option>
        </select>
      </div>
      {topo}
      <div className="campo">
        <label htmlFor={`${id}-vidro`}>Vidro</label>
        <select
          id={`${id}-vidro`}
          className="f"
          value={item.materialId ?? ""}
          disabled={somenteLeitura}
          onChange={(e) => onAlterar({ materialId: Number(e.target.value) })}
        >
          {item.materialId === null && <option value="">Escolha o vidro</option>}
          {opcoes.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nome}
            </option>
          ))}
        </select>
        {inativo && (
          <p className="campo-erro" role="alert">
            {MSG_ORC.materialInativo}
          </p>
        )}
      </div>
      <div className="grid3">
        <div className="campo">
          <label htmlFor={`${id}-largura`}>Largura (cm)</label>
          <input
            id={`${id}-largura`}
            className="f"
            inputMode="decimal"
            autoComplete="off"
            disabled={somenteLeitura}
            value={item.larguraCm}
            onChange={(e) => {
              tocar("largura");
              onAlterar({ larguraCm: limitarEntradaDecimal(e.target.value, 1).replace("-", "") });
            }}
            onBlur={() => {
              tocar("largura");
              const v = arredondarCampoMedida(item.larguraCm);
              if (v !== item.larguraCm) onAlterar({ larguraCm: v });
            }}
            {...liga("largura")}
          />
          {mensagem("largura")}
        </div>
        <div className="campo">
          <label htmlFor={`${id}-altura`}>Altura (cm)</label>
          <input
            id={`${id}-altura`}
            className="f"
            inputMode="decimal"
            autoComplete="off"
            disabled={somenteLeitura}
            value={item.alturaCm}
            onChange={(e) => {
              tocar("altura");
              onAlterar({ alturaCm: limitarEntradaDecimal(e.target.value, 1).replace("-", "") });
            }}
            onBlur={() => {
              tocar("altura");
              const v = arredondarCampoMedida(item.alturaCm);
              if (v !== item.alturaCm) onAlterar({ alturaCm: v });
            }}
            {...liga("altura")}
          />
          {mensagem("altura")}
        </div>
        <div className="campo">
          <label htmlFor={`${id}-qtd`}>Quantidade</label>
          <input
            id={`${id}-qtd`}
            className="f"
            inputMode="numeric"
            autoComplete="off"
            disabled={somenteLeitura}
            value={item.quantidade}
            onChange={(e) => {
              tocar("quantidade");
              onAlterar({ quantidade: e.target.value.replace(/\D/g, "").slice(0, 3) });
            }}
            onBlur={() => tocar("quantidade")}
            {...liga("quantidade")}
          />
          {mensagem("quantidade")}
        </div>
      </div>
      {maquete}
      {avisoVao && (
        <p className="campo-erro" role="alert">
          {avisoVao}
        </p>
      )}
      <div className="item-peca">
        <div className="previa-peca">
          <DesenhoPeca larguraCm={item.larguraCm} alturaCm={item.alturaCm} />
        </div>
        <div className="item-valor">
          <span className="medidas">
            {item.larguraCm && item.alturaCm ? `${item.larguraCm} x ${item.alturaCm} cm` : "Informe as medidas"}
          </span>
          {valor !== null && area !== null ? (
            <>
              <span className="d">{formatarDecimal(area, 2)} m²</span>
              <strong>{formatarMoeda(valor)}</strong>
            </>
          ) : (
            <span className="d">Valor do item aparece com as medidas completas</span>
          )}
        </div>
      </div>
      {rodape}
    </section>
  );
}
