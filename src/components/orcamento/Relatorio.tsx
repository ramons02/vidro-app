"use client";
import Link from "next/link";
import { useState } from "react";
import DataConclusao from "@/components/orcamento/DataConclusao";
import ResumoFiscal from "@/components/orcamento/ResumoFiscal";
import Proposta from "@/components/proposta/Proposta";
import GuiaObra from "@/components/relatorio/GuiaObra";
import PlanoCorte from "@/components/relatorio/PlanoCorte";
import ProjetoTempera from "@/components/relatorio/ProjetoTempera";
import { lerRascunho } from "@/lib/orcamentos/local";
import { abasRelatorio, MSG_EM_BREVE } from "@/lib/orcamentos/relatorio/abas";

/** Id do orçamento no servidor: o do rascunho local ou a própria referência numérica. */
function idServidor(referencia: string): number | null {
  const r = lerRascunho(referencia);
  if (r?.idServidor !== undefined) return r.idServidor;
  return /^\d+$/.test(referencia) ? Number(referencia) : null;
}

/**
 * Relatório do orçamento aprovado (HU-15): quatro abas. A Proposta reaproveita a folha, o PDF e a assinatura
 * da HU-13 e da HU-14; as abas de têmpera, plano de corte e guia são as das HUs 16, 17 e 18.
 */
export default function Relatorio({ referencia }: { referencia: string }) {
  const [ativa, setAtiva] = useState(abasRelatorio[0].id);
  const aba = abasRelatorio.find((a) => a.id === ativa) ?? abasRelatorio[0];
  const id = idServidor(referencia);
  return (
    <>
      <h2>Relatório</h2>
      {id !== null && (
        <>
          <Link className="btn ghost atalho-compras" href={`/sistema/compras?orcamento=${id}`}>
            Lista de compras
          </Link>
          <Link className="btn ghost atalho-compras" href={`/sistema/documentos?orcamento=${id}`}>
            Contratos e recibos
          </Link>
        </>
      )}
      <DataConclusao idServidor={id} />
      <ResumoFiscal idServidor={id} />
      <div className="abas" role="tablist" aria-label="Relatório do orçamento">
        {abasRelatorio.map((a) => (
          <button
            key={a.id}
            type="button"
            role="tab"
            id={`aba-${a.id}`}
            aria-selected={a.id === ativa}
            aria-controls="painel-relatorio"
            className={a.id === ativa ? "on" : ""}
            onClick={() => setAtiva(a.id)}
          >
            {a.rotulo}
          </button>
        ))}
      </div>
      <div id="painel-relatorio" role="tabpanel" aria-labelledby={`aba-${aba.id}`}>
        {aba.id === "tempera" ? (
          <ProjetoTempera idServidor={idServidor(referencia)} />
        ) : aba.id === "corte" ? (
          <PlanoCorte idServidor={idServidor(referencia)} />
        ) : aba.id === "guia" ? (
          <GuiaObra idServidor={idServidor(referencia)} />
        ) : aba.disponivel ? (
          <Proposta referencia={referencia} />
        ) : (
          <div className="aviso" role="status">
            {MSG_EM_BREVE}
          </div>
        )}
      </div>
    </>
  );
}
