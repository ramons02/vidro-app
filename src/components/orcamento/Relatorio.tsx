"use client";
import { useState } from "react";
import Proposta from "@/components/proposta/Proposta";
import { abasRelatorio, MSG_EM_BREVE } from "@/lib/orcamentos/relatorio/abas";

/**
 * Relatório do orçamento aprovado (HU-15): quatro abas. A Proposta reaproveita a folha, o PDF e a assinatura
 * da HU-13 e da HU-14; as demais mostram "Disponível em breve." até as HUs 16, 17 e 18.
 */
export default function Relatorio({ referencia }: { referencia: string }) {
  const [ativa, setAtiva] = useState(abasRelatorio[0].id);
  const aba = abasRelatorio.find((a) => a.id === ativa) ?? abasRelatorio[0];
  return (
    <>
      <h2>Relatório</h2>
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
        {aba.disponivel ? (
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
