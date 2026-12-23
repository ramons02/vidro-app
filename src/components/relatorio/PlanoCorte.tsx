"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { entregarArquivo } from "@/lib/entregarArquivo";
import { baixarPdfPlano, buscarPlano, registrarEnvio } from "@/lib/planoCorte/api";
import { cm1Br, metrosBr, MSG_CORTE, type PlanoCorte as Plano } from "@/lib/planoCorte/tipos";
import { dataHoraBr } from "@/lib/projetoTempera/tipos";
import { textoDaFalha } from "@/lib/recurso";
import BarraCorte from "./BarraCorte";
import ParametrosCorte from "./ParametrosCorte";

type Carga = { estado: "carregando" } | { estado: "erro"; mensagem: string } | { estado: "ok" };

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/**
 * Aba "Plano de corte" do relatório do orçamento Aprovado (HU-17): folgas, perfil total, barras desenhadas por perfil e cor,
 * parâmetros de corte e envio do PDF. A API calcula tudo a cada abertura; a tela só exibe. Tudo exige conexão.
 */
export default function PlanoCorte({ idServidor }: { idServidor: number | null }) {
  const [carga, setCarga] = useState<Carga>({ estado: "carregando" });
  const [plano, setPlano] = useState<Plano | null>(null);
  const [aviso, setAviso] = useState("");
  const [info, setInfo] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const trava = useRef(false);
  const concluidoEm = useRef(0);

  const carregar = useCallback(async () => {
    if (idServidor === null) return { estado: "erro", mensagem: MSG_CORTE.sincronizar } as const;
    if (!navigator.onLine) return { estado: "erro", mensagem: MSG_CORTE.semConexaoVer } as const;
    const r = await buscarPlano(idServidor);
    if (r.ok) return { estado: "ok", plano: r.dados } as const;
    if (r.tipo === "sessao") {
      expirarSessao(MSG.sessao);
      return null;
    }
    return { estado: "erro", mensagem: textoDaFalha(r) } as const;
  }, [idServidor]);

  useEffect(() => {
    let vivo = true;
    carregar().then((r) => {
      if (!vivo || !r) return;
      if (r.estado === "ok") setPlano(r.plano);
      setCarga(r.estado === "ok" ? { estado: "ok" } : r);
    });
    return () => {
      vivo = false;
    };
  }, [carregar]);

  async function recalcular() {
    const r = await carregar();
    if (r?.estado === "ok") setPlano(r.plano);
    else if (r) setAviso(r.mensagem);
  }

  if (carga.estado === "carregando") return <p className="splash">Carregando...</p>;
  if (carga.estado === "erro" || !plano || idServidor === null) {
    return (
      <div className="aviso" role="alert">
        {carga.estado === "erro" ? carga.mensagem : MSG_CORTE.carregar}
      </div>
    );
  }
  const id = idServidor;
  const p = plano;

  async function enviar() {
    // Segundo toque logo depois de um envio concluído não gera outro registro.
    if (trava.current || Date.now() - concluidoEm.current < 1500) return;
    setAviso("");
    setInfo("");
    if (!navigator.onLine) return setAviso(MSG_CORTE.semConexaoEnvio);
    trava.current = true;
    setOcupado(true);
    const fim = (mensagem: string) => {
      trava.current = false;
      setOcupado(false);
      setAviso(mensagem);
    };
    const pdf = await baixarPdfPlano(id);
    if (!pdf.ok) {
      if (pdf.tipo === "sessao") return expirarSessao(MSG.sessao);
      return fim(pdf.mensagem);
    }
    if ((await entregarArquivo(pdf.blob, pdf.nome, true)) === "cancelado") {
      trava.current = false;
      return setOcupado(false);
    }
    const r = await registrarEnvio(id);
    if (!r.ok) {
      if (r.tipo === "sessao") return expirarSessao(MSG.sessao);
      return fim(textoDaFalha(r));
    }
    setPlano((a) => (a ? { ...a, envios: [r.dados, ...a.envios] } : a));
    setInfo(r.mensagem || "Envio registrado.");
    concluidoEm.current = Date.now();
    trava.current = false;
    setOcupado(false);
  }

  const historico = [...p.envios].sort((a, b) => new Date(b.enviadoEm).getTime() - new Date(a.enviadoEm).getTime());

  return (
    <>
      <h3 className="tempera-titulo">{`Plano de corte ${p.numero}`}</h3>
      {p.avisos.map((a) => (
        <div className="aviso" role="status" key={a}>
          {a}
        </div>
      ))}
      <section className="card" aria-label="Folgas e totais">
        <h3>Folgas da linha</h3>
        <ul className="corte-linhas">
          {p.linhasUsadas.map((l) => (
            <li key={l.linha}>{`${l.linha}: trespasse ${cm1Br(l.trespasseCm)} cm, desconto de altura ${cm1Br(l.descontoAlturaCm)} cm`}</li>
          ))}
        </ul>
        <p className="tempera-area">{`Total de perfil: ${metrosBr(p.totalPerfilMetros)} m`}</p>
        <p className="tempera-area">{`Barras: ${p.totalBarras}`}</p>
      </section>
      {p.grupos.map((g) => (
        <section className="card corte-grupo" key={`${g.perfil}|${g.cor}`} aria-label={`${g.perfil} ${g.cor}`}>
          <h3>{`${g.perfil} (${g.cor})`}</h3>
          <p className="sub">{`${plural(g.totalPecas, "peça", "peças")}, ${metrosBr(g.totalMetros)} m, ${plural(g.barras.length, "barra", "barras")}`}</p>
          {g.barras.map((b) => (
            <div key={b.numero}>
              <BarraCorte barra={b} />
              <ul className="corte-pecas">
                {b.pecas.map((x, i) => (
                  <li key={i}>
                    <span>{x.peca}</span>
                    <span>{`${cm1Br(x.medidaCm)} cm`}</span>
                    <span className="pill p-blue">{x.angulo}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      ))}
      {p.pecasForaDaBarra.length > 0 && (
        <section className="card" aria-label="Peças fora da barra">
          <h3>Peças fora da barra</h3>
          <ul className="corte-linhas">
            {p.pecasForaDaBarra.map((x, i) => (
              <li key={i}>{`${x.peca}: ${cm1Br(x.medidaCm)} cm`}</li>
            ))}
          </ul>
        </section>
      )}
      <ParametrosCorte
        key={`${p.comprimentoBarraCm}|${p.perdaSerraCm}`}
        comprimentoBarraCm={p.comprimentoBarraCm}
        perdaSerraCm={p.perdaSerraCm}
        onSalvo={recalcular}
      />
      {info && (
        <div className="aviso" role="status">
          {info}
        </div>
      )}
      {aviso && (
        <div className="erro" role="alert">
          {aviso}
        </div>
      )}
      <button type="button" className="btn block" disabled={!p.podeEnviar || ocupado} onClick={enviar}>
        {ocupado ? "Enviando…" : "Enviar plano de corte"}
      </button>
      {historico.length > 0 && (
        <section className="card tempera-envios" aria-label="Envios registrados">
          <h3>Envios registrados</h3>
          <ul>
            {historico.map((x) => (
              <li key={x.id}>{dataHoraBr(x.enviadoEm)}</li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
