"use client";
import { useEffect, useId, useState } from "react";
import { listarFornecedores, type Fornecedor } from "@/lib/fornecedores/api";
import { ordenarPorNome } from "@/lib/clientes/normalizarBusca";

/** Fornecedor já vinculado, mostrado mesmo inativo (com a marca) para não perder o vínculo. */
export type FornecedorAtual = { id: number; nome: string; ativo: boolean };

/** Escolha do fornecedor no material: só ativos, mais "Sem fornecedor" e o vínculo atual. */
export default function FornecedorSelect({
  valor,
  atual,
  onChange,
}: {
  valor: number | null;
  atual?: FornecedorAtual | null;
  onChange: (id: number | null) => void;
}) {
  const id = useId();
  const [ativos, setAtivos] = useState<Fornecedor[]>([]);

  useEffect(() => {
    let vivo = true;
    // Falha ao carregar não derruba o formulário: fica só "Sem fornecedor" e o vínculo atual.
    void listarFornecedores().then((r) => {
      if (vivo && r.ok) setAtivos(ordenarPorNome((r.dados ?? []).filter((x) => x.ativo)));
    });
    return () => {
      vivo = false;
    };
  }, []);

  const atualForaDaLista = atual && !ativos.some((x) => x.id === atual.id) ? atual : null;

  return (
    <div className="campo">
      <label htmlFor={`${id}-fornecedor`}>Fornecedor</label>
      <select
        id={`${id}-fornecedor`}
        className="f"
        value={valor === null ? "" : String(valor)}
        onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
      >
        <option value="">Sem fornecedor</option>
        {atualForaDaLista && (
          <option value={atualForaDaLista.id}>
            {atualForaDaLista.ativo ? atualForaDaLista.nome : `${atualForaDaLista.nome} (inativo)`}
          </option>
        )}
        {ativos.map((x) => (
          <option key={x.id} value={x.id}>
            {x.nome}
          </option>
        ))}
      </select>
    </div>
  );
}
