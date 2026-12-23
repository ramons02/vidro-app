"use client";
import { useCallback, useEffect, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { buscarResumo, listarObras } from "@/lib/financeiro/api";
import {
  dataBr,
  ehNegativo,
  hojeSaoPaulo,
  intervalo,
  margem,
  moeda,
  moedaComSinal,
  PERIODOS,
  type ChavePeriodo,
} from "@/lib/financeiro/formato";
import { MSG_FIN, type Obra, type Resumo } from "@/lib/financeiro/tipos";
import { textoDaFalha } from "@/lib/recurso";
import GraficoReceita from "./GraficoReceita";
import LancamentoForm from "./LancamentoForm";
import ObraLancamentos from "./ObraLancamentos";

type Carga = { estado: "carregando" } | { estado: "erro"; mensagem: string } | { estado: "ok" };

/** Tela Financeiro (HU-19): indicadores do período, gráfico, lucro por obra, saldo pendente e lançamentos. Tudo exige conexão. */
export default function Financeiro() {
  const [periodo, setPeriodo] = useState<ChavePeriodo>("ESTE_MES");
  const [carga, setCarga] = useState<Carga>({ estado: "carregando" });
  const [resumo, setResumo] = useState<Resumo | null>(null);
  const [obras, setObras] = useState<Obra[]>([]);
  const [versao, setVersao] = useState(0);
  const [novo, setNovo] = useState(false);
  const [obraAberta, setObraAberta] = useState<number | null>(null);
  const [mensagem, setMensagem] = useState("");
  const [avisos, setAvisos] = useState<string[]>([]);

  useEffect(() => {
    let vivo = true;
    (async () => {
      if (!navigator.onLine) return vivo && setCarga({ estado: "erro", mensagem: MSG_FIN.semConexaoVer });
      const { de, ate } = intervalo(periodo, hojeSaoPaulo());
      const [r, o] = await Promise.all([buscarResumo(de, ate), listarObras()]);
      if (!vivo) return;
      for (const x of [r, o]) {
        if (!x.ok && x.tipo === "sessao") return expirarSessao(MSG.sessao);
      }
      if (!r.ok) return setCarga({ estado: "erro", mensagem: textoDaFalha(r) });
      setResumo(r.dados);
      if (o.ok) setObras(o.dados);
      setCarga({ estado: "ok" });
    })();
    return () => {
      vivo = false;
    };
  }, [periodo, versao]);

  const aposMudar = useCallback((m: string, a: string[] = []) => {
    setMensagem(m);
    setAvisos(a);
    setNovo(false);
    setVersao((v) => v + 1);
  }, []);

  const situacaoDa = (id: number) => obras.find((o) => o.orcamentoId === id)?.situacao;

  return (
    <>
      <h2>Financeiro</h2>
      <p className="sub">Lucro e despesas por obra</p>

      <div className="fin-barra">
        <div className="campo">
          <label htmlFor="fin-periodo">Período</label>
          <select id="fin-periodo" className="f" value={periodo} onChange={(e) => setPeriodo(e.target.value as ChavePeriodo)}>
            {PERIODOS.map((p) => (
              <option key={p.chave} value={p.chave}>
                {p.rotulo}
              </option>
            ))}
          </select>
        </div>
        <button type="button" className="btn" onClick={() => { setMensagem(""); setAvisos([]); setNovo(true); }} disabled={novo}>
          Novo lançamento
        </button>
      </div>

      {mensagem && (
        <div className="ok-msg" role="status">
          {mensagem}
        </div>
      )}
      {avisos.map((a) => (
        <div key={a} className="aviso" role="status">
          {a}
        </div>
      ))}

      {novo && (
        <LancamentoForm obras={obras} onSalvo={(l, m) => aposMudar(m, l.avisos)} onCancelar={() => setNovo(false)} />
      )}

      {carga.estado === "carregando" && <p className="splash">Carregando...</p>}
      {carga.estado === "erro" && (
        <div className="aviso" role="alert">
          {carga.mensagem}{" "}
          <button type="button" className="lnk" onClick={() => setVersao((v) => v + 1)}>
            Tentar novamente
          </button>
        </div>
      )}

      {carga.estado === "ok" && resumo && (
        <>
          <p className="sub">
            Período: {dataBr(resumo.periodo.de)} a {dataBr(resumo.periodo.ate)}
          </p>
          <div className="kpis">
            <div className="kpi">
              <small>Receitas</small>
              <b>{moeda(resumo.receitas)}</b>
            </div>
            <div className="kpi">
              <small>Despesas</small>
              <b>{moeda(resumo.despesas)}</b>
            </div>
            <div className="kpi">
              <small>Lucro</small>
              <b className={ehNegativo(resumo.lucro) ? "neg" : "pos"}>{moeda(resumo.lucro)}</b>
            </div>
            <div className="kpi">
              <small>Margem</small>
              <b className={resumo.margemPercentual && ehNegativo(resumo.margemPercentual) ? "neg" : undefined}>
                {margem(resumo.margemPercentual)}
              </b>
            </div>
          </div>

          <GraficoReceita meses={resumo.receitaMensal} />

          <div className="card">
            <h3>Lucro por obra</h3>
            {resumo.lucroPorObra.length === 0 && <p className="vazio">Nenhuma obra com movimento neste período.</p>}
            <ul className="usuarios">
              {resumo.lucroPorObra.map((o) => (
                <li key={o.orcamentoId} className="row">
                  <button type="button" className="abrir grow" onClick={() => setObraAberta(o.orcamentoId)} aria-label={`Abrir obra ${o.numero}`}>
                    <span className="t">
                      {o.numero} {o.cliente}
                    </span>
                    <span className="d">
                      {o.descricao} · Receita {moeda(o.receita)} · Custo {moeda(o.custo)}
                    </span>
                  </button>
                  <span className={`v ${o.prejuizo ? "neg" : "pos"}`}>{moedaComSinal(o.lucro)}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="card">
            <h3>Saldo pendente das obras</h3>
            {resumo.saldoPendente.length === 0 && <p className="vazio">Nenhuma obra com saldo a receber.</p>}
            <ul className="usuarios">
              {resumo.saldoPendente.map((o) => {
                const sit = situacaoDa(o.orcamentoId);
                return (
                  <li key={o.orcamentoId} className="row">
                    <button type="button" className="abrir grow" onClick={() => setObraAberta(o.orcamentoId)} aria-label={`Abrir obra ${o.numero}`}>
                      <span className="t">
                        {o.numero} {o.cliente}
                      </span>
                      <span className="d">
                        {o.descricao} · Obra {moeda(o.valorObra)} · Recebido {moeda(o.recebido)}
                      </span>
                      <span className={`d ${o.vencido ? "vencido" : ""}`}>
                        {o.proximoVencimento ? `Vence em ${dataBr(o.proximoVencimento)}` : MSG_FIN.semVencimento}
                      </span>
                      <span className="pills">
                        {o.vencido && <span className="pill p-bad">Vencido</span>}
                        {sit && (
                          <span className={`pill ${sit === "CONCLUIDA" ? "p-ok" : "p-blue"}`}>
                            {sit === "CONCLUIDA" ? "Concluída" : "Em andamento"}
                          </span>
                        )}
                      </span>
                    </button>
                    <span className="v">{moeda(o.saldo)}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </>
      )}

      {obraAberta !== null && (
        <ObraLancamentos
          orcamentoId={obraAberta}
          obras={obras}
          versao={versao}
          onMudou={aposMudar}
          onFechar={() => setObraAberta(null)}
        />
      )}
    </>
  );
}
