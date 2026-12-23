"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { listarProximos } from "@/lib/agenda/api";
import { quando, ROTULO_TIPO } from "@/lib/agenda/rotulos";
import { MSG_AGENDA, type Agendamento } from "@/lib/agenda/tipos";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { textoDaFalha } from "@/lib/recurso";

type Carga = { estado: "carregando" } | { estado: "erro"; mensagem: string } | { estado: "ok"; itens: Agendamento[] };

/**
 * Próximos compromissos (HU-20, CA-4) para a tela Início (HU-23): a API devolve a partir de agora, com limite.
 * Sem conexão mostra o aviso da agenda.
 */
export default function ProximosCompromissos({ limite = 3 }: { limite?: number }) {
  const [carga, setCarga] = useState<Carga>({ estado: "carregando" });

  useEffect(() => {
    let vivo = true;
    void (async () => {
      if (!navigator.onLine) return vivo && setCarga({ estado: "erro", mensagem: MSG_AGENDA.semConexao });
      const r = await listarProximos(limite);
      if (!vivo) return;
      if (r.ok) return setCarga({ estado: "ok", itens: r.dados });
      if (r.tipo === "sessao") return expirarSessao(MSG.sessao);
      setCarga({ estado: "erro", mensagem: textoDaFalha(r) });
    })();
    return () => {
      vivo = false;
    };
  }, [limite]);

  return (
    <section className="card" aria-label="Próximos compromissos">
      <h3>Próximos compromissos</h3>
      {carga.estado === "carregando" && <p className="vazio">Carregando...</p>}
      {carga.estado === "erro" && <p className="vazio">{carga.mensagem}</p>}
      {carga.estado === "ok" && carga.itens.length === 0 && <p className="vazio">{MSG_AGENDA.vazio}</p>}
      {carga.estado === "ok" && carga.itens.length > 0 && (
        <ul className="usuarios">
          {carga.itens.map((a) => (
            <li key={a.id} className="row">
              <div className="grow">
                <span className="t">{quando(a)}</span>
                <span className="d">
                  {ROTULO_TIPO[a.tipo]} · {a.cliente.nome}
                </span>
                <span className="d">{a.endereco}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Link href="/sistema/agenda" className="lnk lnk-bloco">
        Ver agenda
      </Link>
    </section>
  );
}
