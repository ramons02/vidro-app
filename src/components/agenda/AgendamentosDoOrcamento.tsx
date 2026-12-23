"use client";
import { useEffect, useState } from "react";
import { listarDoOrcamento } from "@/lib/agenda/api";
import { quando, ROTULO_TIPO } from "@/lib/agenda/rotulos";
import type { Agendamento } from "@/lib/agenda/tipos";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";

/**
 * Compromissos de um orçamento (HU-20, CA-5): tipo, data e hora de cada um. Sem compromissos, sem conexão ou
 * com falha, não mostra nada: a agenda não deve atrapalhar a tela do orçamento.
 */
export default function AgendamentosDoOrcamento({ orcamentoId }: { orcamentoId: number | null }) {
  const [itens, setItens] = useState<Agendamento[]>([]);

  useEffect(() => {
    let vivo = true;
    void (async () => {
      if (orcamentoId === null || !navigator.onLine) return vivo && setItens([]);
      const r = await listarDoOrcamento(orcamentoId);
      if (!vivo) return;
      if (r.ok) return setItens(r.dados.filter((a) => a.situacao === "AGENDADO"));
      if (r.tipo === "sessao") return expirarSessao(MSG.sessao);
      setItens([]);
    })();
    return () => {
      vivo = false;
    };
  }, [orcamentoId]);

  if (itens.length === 0) return null;
  return (
    <section className="card" aria-label="Compromissos do orçamento">
      <h3>Compromissos marcados</h3>
      <ul className="usuarios">
        {itens.map((a) => (
          <li key={a.id} className="row">
            <div className="grow">
              <span className="t">
                {ROTULO_TIPO[a.tipo]}: {quando(a)}
              </span>
              <span className="d">{a.endereco}</span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
