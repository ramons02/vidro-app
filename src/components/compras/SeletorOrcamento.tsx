"use client";
import { useEffect, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { listarAprovados } from "@/lib/compras/api";
import { MSG_COMPRAS, type OrcamentoAprovado } from "@/lib/compras/tipos";
import { textoDaFalha } from "@/lib/recurso";

/** Escolha do orçamento Aprovado (FR-009). Só o número aparece: nenhum dado do cliente (FR-015). */
export default function SeletorOrcamento({
  valor,
  online,
  onEscolher,
}: {
  valor: number | null;
  online: boolean;
  onEscolher: (id: number | null) => void;
}) {
  const [lista, setLista] = useState<OrcamentoAprovado[] | null>(null);
  const [falha, setFalha] = useState("");

  useEffect(() => {
    if (!online) return;
    let vivo = true;
    listarAprovados().then((r) => {
      if (!vivo) return;
      if (r.ok) {
        setLista(r.dados);
        setFalha("");
      } else if (r.tipo === "sessao") {
        expirarSessao(MSG.sessao);
      } else {
        setFalha(r.tipo === "rede" ? MSG_COMPRAS.carregarOrcamentos : textoDaFalha(r));
      }
    });
    return () => {
      vivo = false;
    };
  }, [online]);

  const opcoes = lista ?? [];
  const falta = valor !== null && !opcoes.some((o) => o.id === valor);
  return (
    <div className="campo">
      <label htmlFor="orcamento-compras">Orçamento aprovado</label>
      <select
        id="orcamento-compras"
        className="f"
        value={valor === null ? "" : String(valor)}
        onChange={(e) => onEscolher(e.target.value === "" ? null : Number(e.target.value))}
      >
        <option value="">Escolha o orçamento</option>
        {falta && <option value={String(valor)}>{`Orçamento ${valor}`}</option>}
        {opcoes.map((o) => (
          <option key={o.id} value={String(o.id)}>
            {o.numeroFormatado}
          </option>
        ))}
      </select>
      {lista && lista.length === 0 && <p className="vazio">{MSG_COMPRAS.nenhumAprovado}</p>}
      {falha && (
        <p className="campo-erro" role="alert">
          {falha}
        </p>
      )}
    </div>
  );
}
