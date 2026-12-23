"use client";
import Link from "next/link";
import { useState } from "react";
import { MSG_EXIGE_CONEXAO } from "@/components/offline/ExigeConexao";
import { useOnline } from "@/lib/useOnline";

const ATALHOS = [
  { rotulo: "Orçamento", href: "/sistema/orcamentos/novo", precisaRede: false },
  { rotulo: "Calculadora", href: "/sistema/calculadora", precisaRede: false },
  { rotulo: "Cliente", href: "/sistema/clientes", precisaRede: false },
  { rotulo: "Agenda", href: "/sistema/agenda", precisaRede: true },
] as const;

/** Atalhos do Início (FR-005). A agenda não é recurso offline: sem conexão o atalho avisa (FR-012). */
export default function Atalhos() {
  const online = useOnline();
  const [aviso, setAviso] = useState(false);
  return (
    <div className="ini-atalhos-bloco">
      <div className="ini-atalhos">
        {ATALHOS.map((a) =>
          a.precisaRede && !online ? (
            <button key={a.rotulo} type="button" className="ini-atalho" onClick={() => setAviso(true)}>
              {a.rotulo}
            </button>
          ) : (
            <Link key={a.rotulo} href={a.href} className="ini-atalho">
              {a.rotulo}
            </Link>
          ),
        )}
      </div>
      {aviso && !online && (
        <div className="aviso" role="status">
          {MSG_EXIGE_CONEXAO}
        </div>
      )}
    </div>
  );
}
