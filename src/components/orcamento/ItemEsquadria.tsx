"use client";
import { useId } from "react";
import { formatarDecimal, formatarMoeda } from "@/lib/decimal";
import type { Parametros } from "@/lib/orcamentos/parametros";
import { linhasAtivas, MSG_PARAMETROS } from "@/lib/orcamentos/parametros";
import type { AvisosEsquadria } from "@/lib/orcamentos/resumo";
import type { EsquadriaLocal } from "@/lib/orcamentos/tipos";
import TabelaCorte, { type LinhaTabelaCorte } from "./TabelaCorte";

/** O que o item de esquadria mostra: o cálculo do aparelho ou, depois de sincronizar, o que o servidor gravou. */
export type ExibicaoEsquadria = {
  cortes: LinhaTabelaCorte[];
  /** Metros de perfil com 2 casas. */
  perfilTotalExibicao: string;
  valorPerfil: string;
  valorVidro: string;
  linhaNome: string;
  corNome: string;
};

type Props = {
  esquadria: EsquadriaLocal | undefined;
  parametros: Parametros | null;
  avisos: AvisosEsquadria;
  somenteLeitura: boolean;
  onAlterar: (parcial: Partial<EsquadriaLocal>) => void;
};

/** Escolhas da esquadria: tipologia de alumínio, linha do perfil e cor. Trocar a linha recalcula o item na hora. */
export default function ItemEsquadria({ esquadria, parametros, avisos, somenteLeitura, onAlterar }: Props) {
  const id = useId();
  const e = esquadria ?? { tipologiaId: null, linhaId: null, corId: null };
  const tipologias = parametros?.tipologias ?? [];
  const linhas = parametros ? linhasAtivas(parametros) : [];
  const linhaAtual = parametros?.linhas.find((l) => l.id === e.linhaId);
  const opcoesLinha = linhaAtual && !linhaAtual.ativo ? [linhaAtual, ...linhas] : linhas;
  const cores = parametros?.cores ?? [];
  const escolher = (campo: keyof EsquadriaLocal) => (ev: React.ChangeEvent<HTMLSelectElement>) =>
    onAlterar({ [campo]: ev.target.value === "" ? null : Number(ev.target.value) });
  const erro = (t?: string) =>
    t && (
      <p className="campo-erro" role="alert">
        {t}
      </p>
    );

  return (
    <>
      {parametros?.semBiblioteca && (
        <div className="aviso" role="status">
          {MSG_PARAMETROS.semBiblioteca}
        </div>
      )}
      {parametros && !parametros.semBiblioteca && tipologias.length === 0 && (
        <div className="aviso" role="status">
          {MSG_PARAMETROS.semTipologia}
        </div>
      )}
      {parametros?.semCores && (
        <div className="aviso" role="status">
          {MSG_PARAMETROS.semCores}
        </div>
      )}
      <div className="campo">
        <label htmlFor={`${id}-tipologia`}>Tipologia</label>
        <select id={`${id}-tipologia`} className="f" value={e.tipologiaId ?? ""} disabled={somenteLeitura} onChange={escolher("tipologiaId")}>
          {e.tipologiaId === null && <option value="">Escolha a tipologia</option>}
          {e.tipologiaId !== null && !tipologias.some((t) => t.id === e.tipologiaId) && <option value={e.tipologiaId}>Tipologia indisponível</option>}
          {tipologias.map((t) => (
            <option key={t.id} value={t.id}>
              {t.nome}
            </option>
          ))}
        </select>
        {erro(avisos.tipologia)}
      </div>
      <div className="grid2">
        <div className="campo">
          <label htmlFor={`${id}-linha`}>Linha do perfil</label>
          <select id={`${id}-linha`} className="f" value={e.linhaId ?? ""} disabled={somenteLeitura} onChange={escolher("linhaId")}>
            {e.linhaId === null && <option value="">Escolha a linha</option>}
            {e.linhaId !== null && !opcoesLinha.some((l) => l.id === e.linhaId) && <option value={e.linhaId}>Linha indisponível</option>}
            {opcoesLinha.map((l) => (
              <option key={l.id} value={l.id}>
                {l.nome}
              </option>
            ))}
          </select>
          {erro(avisos.linha)}
        </div>
        <div className="campo">
          <label htmlFor={`${id}-cor`}>Cor</label>
          <select id={`${id}-cor`} className="f" value={e.corId ?? ""} disabled={somenteLeitura} onChange={escolher("corId")}>
            {e.corId === null && <option value="">Escolha a cor</option>}
            {cores.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
          {erro(avisos.cor)}
        </div>
      </div>
      {erro(avisos.bloco)}
    </>
  );
}

/** Lista de corte e rodapé do item: perfil total, linha, cor e a composição do valor (vidro mais perfil). */
export function RodapeEsquadria({ exibicao }: { exibicao: ExibicaoEsquadria }) {
  return (
    <div className="esq-rodape">
      <TabelaCorte cortes={exibicao.cortes} />
      <div className="esq-linhas">
        <span>Perfil total</span>
        <strong>{formatarDecimal(exibicao.perfilTotalExibicao, 2)} m</strong>
      </div>
      <div className="esq-linhas">
        <span>Linha</span>
        <strong>{exibicao.linhaNome}</strong>
      </div>
      <div className="esq-linhas">
        <span>Cor</span>
        <strong>{exibicao.corNome}</strong>
      </div>
      <div className="esq-linhas esq-soma">
        <span>Vidro {formatarMoeda(exibicao.valorVidro)}</span>
        <span>Perfil {formatarMoeda(exibicao.valorPerfil)}</span>
      </div>
    </div>
  );
}
