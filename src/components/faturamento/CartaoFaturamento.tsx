"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao, useSessao } from "@/lib/auth/sessao";
import { obterFaturamento } from "@/lib/faturamento/api";
import { gravarFaturamentoLocal, lerFaturamentoLocal } from "@/lib/faturamento/local";
import { MSG_FAT, type Faturamento } from "@/lib/faturamento/tipos";
import { atualizadoEm } from "@/lib/inicio/formatar";
import { useOnline } from "@/lib/useOnline";
import ResumoFaturamento from "./ResumoFaturamento";

type Carga = "carregando" | "ok" | "local" | "semLocal" | "falha";

/**
 * Cartão da tela Início (HU-31): faturamento do ano, limite do MEI, percentual e avisos. Sem conexão mostra o último
 * valor guardado, com a data; lançar vendas e mudar o limite ficam na página de faturamento e exigem conexão.
 */
export default function CartaoFaturamento() {
  const { semRede } = useSessao();
  const online = useOnline();
  const [carga, setCarga] = useState<Carga>("carregando");
  const [dados, setDados] = useState<Faturamento | null>(null);
  const [visto, setVisto] = useState("");
  const requisicao = useRef(0);

  const carregar = useCallback(async () => {
    const minha = ++requisicao.current;
    const daCopia = () => {
      const c = lerFaturamentoLocal();
      setDados(c?.faturamento ?? null);
      setVisto(c?.vistoEm ?? "");
      setCarga(c ? "local" : "semLocal");
    };
    if (!online || semRede) return daCopia();
    const r = await obterFaturamento();
    if (minha !== requisicao.current) return;
    if (r.ok) {
      gravarFaturamentoLocal(r.dados);
      setDados(r.dados);
      setCarga("ok");
    } else if (r.tipo === "sessao") {
      expirarSessao(MSG.sessao);
    } else if (r.tipo === "rede") {
      daCopia();
    } else {
      setCarga("falha");
    }
  }, [online, semRede]);

  useEffect(() => {
    // Primeira carga e volta da conexão.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void carregar();
  }, [carregar]);

  const mostra = dados !== null && (carga === "ok" || carga === "local");

  return (
    <section className="card fat-cartao" aria-label="Faturamento do MEI">
      <h3>Faturamento{mostra ? ` de ${dados.ano}` : ""}</h3>
      {carga === "carregando" && <div className="ini-esq ini-esq-kpi" role="status" aria-label="Carregando faturamento" aria-busy="true" />}
      {carga === "falha" && (
        <p className="fat-nota" role="status">
          {MSG_FAT.falha}{" "}
          <button type="button" className="lnk fat-acao" onClick={() => void carregar()}>
            Tentar o faturamento de novo
          </button>
        </p>
      )}
      {carga === "semLocal" && (
        <p className="fat-nota" role="status">
          {MSG_FAT.semCopia}
        </p>
      )}
      {mostra && (
        <>
          {carga === "local" && visto && <p className="fat-nota">Atualizado em {atualizadoEm(visto)}</p>}
          <ResumoFaturamento f={dados} />
        </>
      )}
      <Link href="/sistema/faturamento" className="lnk lnk-bloco fat-acao">
        Ver faturamento e vendas por fora
      </Link>
    </section>
  );
}
