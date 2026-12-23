"use client";
import Link from "next/link";
import { useState } from "react";
import { MSG_EXIGE_CONEXAO } from "@/components/offline/ExigeConexao";
import MarcaPendente from "@/components/offline/MarcaPendente";
import StatusPill from "@/components/orcamento/StatusPill";
import { destinoDoOrcamento } from "@/components/orcamento/ListaOrcamentos";
import { moeda } from "@/lib/financeiro/formato";
import { MSG_INICIO, type OrcamentoResumo } from "@/lib/inicio/tipos";
import { useVersaoLocal } from "@/lib/offline/db";
import { rascunhosLocaisPendentes } from "@/lib/orcamentos/listaLocal";
import { useOnline } from "@/lib/useOnline";

const LIMITE = 4;

/**
 * Últimos orçamentos do Início (FR-006, FR-010, FR-018): rascunhos criados offline e ainda não enviados ficam no topo
 * com a marca "Aguardando sincronização"; o total exibido continua limitado a 4.
 */
export default function UltimosOrcamentos({ itens }: { itens: OrcamentoResumo[] }) {
  const online = useOnline();
  const [aviso, setAviso] = useState(false);
  useVersaoLocal();
  const locais = rascunhosLocaisPendentes();
  const total = locais.length + itens.length;
  const doServidor = itens.slice(0, Math.max(0, LIMITE - locais.length));

  return (
    <section className="card" aria-label="Últimos orçamentos">
      <h3>Últimos orçamentos</h3>
      {total === 0 ? (
        <p className="vazio">{MSG_INICIO.semOrcamentos}</p>
      ) : (
        <ul className="usuarios">
          {locais.slice(0, LIMITE).map((r) => (
            <li key={`l-${r.idLocal}`} className="row">
              <Link href={destinoDoOrcamento(r)} className="grow orc-linha">
                <span className="orc-linha-topo">
                  <span className="t trunca">{r.clienteNome}</span>
                </span>
                <span className="d trunca">{r.descricao}</span>
                <MarcaPendente visivel variante="pill" />
              </Link>
            </li>
          ))}
          {doServidor.map((o) => {
            const corpo = (
              <>
                <span className="orc-linha-topo">
                  <b className="num">{o.numeroFormatado}</b>
                  <StatusPill status={o.status} />
                </span>
                <span className="t trunca">{o.clienteNome}</span>
                <span className="d trunca">{o.descricao}</span>
              </>
            );
            return (
              <li key={`s-${o.id}`} className="row">
                {online ? (
                  <Link
                    href={destinoDoOrcamento({ id: o.id, idLocal: "", status: o.status })}
                    className="grow orc-linha"
                  >
                    {corpo}
                  </Link>
                ) : (
                  <button type="button" className="grow orc-linha abrir" onClick={() => setAviso(true)}>
                    {corpo}
                  </button>
                )}
                <span className="v">{moeda(o.valorTotal)}</span>
              </li>
            );
          })}
        </ul>
      )}
      {aviso && !online && (
        <div className="aviso" role="status">
          {MSG_EXIGE_CONEXAO}
        </div>
      )}
    </section>
  );
}
