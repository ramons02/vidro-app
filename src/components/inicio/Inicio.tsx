"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import ProximosCompromissos from "@/components/agenda/ProximosCompromissos";
import { MSG } from "@/lib/auth/api";
import { expirarSessao, useSessao } from "@/lib/auth/sessao";
import { obterResumo } from "@/lib/inicio/api";
import { atualizadoEm } from "@/lib/inicio/formatar";
import { gravarResumoLocal, lerResumoLocal } from "@/lib/inicio/resumoLocal";
import { MSG_INICIO, type ResumoInicio } from "@/lib/inicio/tipos";
import { useOnline } from "@/lib/useOnline";
import CartaoFaturamento from "@/components/faturamento/CartaoFaturamento";
import Atalhos from "./Atalhos";
import Indicadores from "./Indicadores";
import Saudacao from "./Saudacao";
import UltimosOrcamentos from "./UltimosOrcamentos";

type Carga = "carregando" | "ok" | "local" | "semLocal" | "falha";

function Esqueleto() {
  return (
    <div role="status" aria-label="Carregando resumo" aria-busy="true">
      <div className="kpis ini-kpis">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="kpi ini-esq ini-esq-kpi" />
        ))}
      </div>
      <div className="ini-cartoes">
        <div className="card ini-esq ini-esq-cartao" />
        <div className="card ini-esq ini-esq-cartao" />
      </div>
    </div>
  );
}

/**
 * Tela Início (HU-23): saudação, quatro indicadores, atalhos, últimos orçamentos e próximos compromissos. Consulta o
 * resumo ao abrir e ao voltar o foco (FR-015); sem conexão mostra o último resumo guardado (FR-012).
 */
export default function Inicio() {
  const { perfil, semRede } = useSessao();
  const online = useOnline();
  const [carga, setCarga] = useState<Carga>("carregando");
  const [resumo, setResumo] = useState<ResumoInicio | null>(null);
  const requisicao = useRef(0);
  const temResumo = useRef(false);

  const carregar = useCallback(async () => {
    const minha = ++requisicao.current;
    const daCopia = () => {
      const copia = lerResumoLocal();
      setResumo(copia?.resumo ?? null);
      temResumo.current = !!copia;
      setCarga(copia ? "local" : "semLocal");
    };
    // Sem conexão, ou com a sessão guardada ainda sem renovar, só há o resumo guardado no aparelho.
    if (!online || semRede) return daCopia();
    if (!temResumo.current) setCarga("carregando");
    const r = await obterResumo();
    if (minha !== requisicao.current) return;
    if (r.ok) {
      gravarResumoLocal(r.dados);
      setResumo(r.dados);
      temResumo.current = true;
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

  useEffect(() => {
    // Ao voltar o foco para o app, o resumo é consultado de novo (FR-015).
    const aoVoltar = () => {
      if (document.visibilityState !== "hidden") void carregar();
    };
    window.addEventListener("focus", aoVoltar);
    document.addEventListener("visibilitychange", aoVoltar);
    return () => {
      window.removeEventListener("focus", aoVoltar);
      document.removeEventListener("visibilitychange", aoVoltar);
    };
  }, [carregar]);

  const mostra = resumo !== null && (carga === "ok" || carga === "local");

  return (
    <>
      <Saudacao nome={resumo?.usuarioNome ?? perfil?.nome ?? ""} />

      {(carga === "local" || carga === "semLocal") && (
        <div className="aviso" role="status">
          {carga === "local" && resumo && <span>Atualizado em {atualizadoEm(resumo.geradoEm)}</span>}
          {carga === "semLocal" && <span>{MSG_INICIO.semResumoLocal}</span>}
        </div>
      )}

      <Atalhos />

      <CartaoFaturamento />

      {carga === "carregando" && <Esqueleto />}
      {carga === "falha" && (
        <div className="erro" role="alert">
          {MSG_INICIO.falha}{" "}
          <button type="button" className="lnk ini-tentar" onClick={() => void carregar()}>
            Tentar de novo
          </button>
        </div>
      )}
      {mostra && (
        <>
          <Indicadores indicadores={resumo.indicadores} />
          <div className="ini-cartoes">
            <UltimosOrcamentos itens={resumo.ultimosOrcamentos} />
            <ProximosCompromissos itens={resumo.proximosCompromissos} />
          </div>
        </>
      )}
    </>
  );
}
