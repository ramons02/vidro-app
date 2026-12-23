"use client";
import Link from "next/link";
import { useId } from "react";
import { limitarEntradaDecimal } from "@/lib/decimal";
import { arredondarCampoMedida } from "@/lib/calculadora/entrada";
import type { Material } from "@/lib/materiais/api";

export type CamposCalc = { largura: string; altura: string; quantidade: string };
export type ErrosCalc = Partial<Record<keyof CamposCalc, string>>;

type Props = {
  campos: CamposCalc;
  erros: ErrosCalc;
  vidros: Material[];
  vidroId: number | null;
  onCampo: (c: keyof CamposCalc, valor: string) => void;
  onSair: (c: keyof CamposCalc) => void;
  onVidro: (id: number) => void;
  /** Sem nenhum vidro cadastrado: mostra o aviso com o atalho para Materiais. */
  semVidros: boolean;
};

/** Campos Largura, Altura, Qtd e Vidro, com mensagem por campo. Os valores nunca saem do aparelho. */
export default function FormularioCalculadora({ campos, erros, vidros, vidroId, onCampo, onSair, onVidro, semVidros }: Props) {
  const id = useId();
  const liga = (c: keyof CamposCalc) => ({
    "aria-invalid": erros[c] ? (true as const) : undefined,
    "aria-describedby": erros[c] ? `${id}-${c}-erro` : undefined,
  });
  const erro = (c: keyof CamposCalc) =>
    erros[c] && (
      <p className="campo-erro" id={`${id}-${c}-erro`} role="alert">
        {erros[c]}
      </p>
    );
  return (
    <form className="card" onSubmit={(e) => e.preventDefault()} noValidate aria-label="Calculadora">
      <div className="grid3">
        <div className="campo">
          <label htmlFor={`${id}-largura`}>Largura (cm)</label>
          <input
            id={`${id}-largura`}
            className="f"
            inputMode="decimal"
            autoComplete="off"
            value={campos.largura}
            onChange={(e) => onCampo("largura", limitarEntradaDecimal(e.target.value, 4).replace("-", ""))}
            onBlur={() => onSair("largura")}
            {...liga("largura")}
          />
          {erro("largura")}
        </div>
        <div className="campo">
          <label htmlFor={`${id}-altura`}>Altura (cm)</label>
          <input
            id={`${id}-altura`}
            className="f"
            inputMode="decimal"
            autoComplete="off"
            value={campos.altura}
            onChange={(e) => onCampo("altura", limitarEntradaDecimal(e.target.value, 4).replace("-", ""))}
            onBlur={() => onSair("altura")}
            {...liga("altura")}
          />
          {erro("altura")}
        </div>
        <div className="campo">
          <label htmlFor={`${id}-qtd`}>Qtd</label>
          <input
            id={`${id}-qtd`}
            className="f"
            inputMode="numeric"
            autoComplete="off"
            value={campos.quantidade}
            onChange={(e) => onCampo("quantidade", e.target.value.replace(/\D/g, "").slice(0, 4))}
            onBlur={() => onSair("quantidade")}
            {...liga("quantidade")}
          />
          {erro("quantidade")}
        </div>
      </div>
      <div className="campo">
        <label htmlFor={`${id}-vidro`}>Vidro</label>
        <select
          id={`${id}-vidro`}
          className="f"
          value={vidroId ?? ""}
          disabled={semVidros}
          onChange={(e) => onVidro(Number(e.target.value))}
        >
          {vidros.map((v) => (
            <option key={v.id} value={v.id}>
              {v.nome}
            </option>
          ))}
        </select>
      </div>
      {semVidros && (
        <div className="aviso" role="status">
          Nenhum tipo de vidro cadastrado. Cadastre em{" "}
          <Link href="/sistema/materiais" className="lnk">
            Materiais
          </Link>
          .
        </div>
      )}
    </form>
  );
}

export { arredondarCampoMedida };
