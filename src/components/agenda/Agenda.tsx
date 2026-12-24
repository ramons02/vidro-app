"use client";
import { useCallback, useEffect, useState } from "react";
import { cancelarAgendamento, listarAgenda } from "@/lib/agenda/api";
import { quando, ROTULO_TIPO } from "@/lib/agenda/rotulos";
import { MSG_AGENDA, type Agendamento } from "@/lib/agenda/tipos";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { textoDaFalha } from "@/lib/recurso";
import AgendamentoForm from "./AgendamentoForm";

type Carga = { estado: "carregando" } | { estado: "erro"; mensagem: string } | { estado: "ok" };
type Modo = { tipo: "lista" } | { tipo: "novo" } | { tipo: "editar"; a: Agendamento } | { tipo: "cancelar"; a: Agendamento };

/** Tela Agenda (HU-20): próximos compromissos em ordem de data e hora, com marcar, editar e cancelar. Tudo exige conexão. */
export default function Agenda() {
  const [incluirCancelados, setIncluirCancelados] = useState(false);
  const [carga, setCarga] = useState<Carga>({ estado: "carregando" });
  const [itens, setItens] = useState<Agendamento[]>([]);
  const [versao, setVersao] = useState(0);
  const [modo, setModo] = useState<Modo>({ tipo: "lista" });
  const [mensagem, setMensagem] = useState("");
  const [avisos, setAvisos] = useState<string[]>([]);
  const [erro, setErro] = useState("");
  const [cancelando, setCancelando] = useState(false);

  useEffect(() => {
    let vivo = true;
    void (async () => {
      if (!navigator.onLine) return vivo && setCarga({ estado: "erro", mensagem: MSG_AGENDA.semConexao });
      const r = await listarAgenda(incluirCancelados);
      if (!vivo) return;
      if (r.ok) {
        setItens(r.dados);
        return setCarga({ estado: "ok" });
      }
      if (r.tipo === "sessao") return expirarSessao(MSG.sessao);
      setCarga({ estado: "erro", mensagem: textoDaFalha(r) });
    })();
    return () => {
      vivo = false;
    };
  }, [incluirCancelados, versao]);

  const aposSalvar = useCallback((_a: Agendamento, m: string, a: string[]) => {
    setMensagem(m);
    setAvisos(a);
    setModo({ tipo: "lista" });
    setVersao((v) => v + 1);
  }, []);

  function abrir(m: Modo) {
    setMensagem("");
    setAvisos([]);
    setErro("");
    setModo(m);
  }

  async function confirmarCancelamento(a: Agendamento) {
    if (cancelando) return;
    setErro("");
    if (!navigator.onLine) return setErro(MSG_AGENDA.semConexao);
    setCancelando(true);
    const r = await cancelarAgendamento(a.id);
    setCancelando(false);
    if (r.ok) {
      setMensagem(r.mensagem);
      setModo({ tipo: "lista" });
      return setVersao((v) => v + 1);
    }
    if (r.tipo === "sessao") return expirarSessao(MSG.sessao);
    setErro(textoDaFalha(r));
  }

  const formAberto = modo.tipo === "novo" || modo.tipo === "editar";

  return (
    <>
      <h2>Agenda</h2>
      <p className="sub">Medições e instalações marcadas</p>

      <div className="fin-barra">
        <label className="marca">
          <input type="checkbox" checked={incluirCancelados} onChange={(e) => setIncluirCancelados(e.target.checked)} />
          Mostrar cancelados
        </label>
        <button type="button" className="btn" onClick={() => abrir({ tipo: "novo" })} disabled={formAberto}>
          + Novo compromisso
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

      {modo.tipo === "novo" && <AgendamentoForm onSalvo={aposSalvar} onCancelar={() => setModo({ tipo: "lista" })} />}
      {modo.tipo === "editar" && <AgendamentoForm key={modo.a.id} agendamento={modo.a} onSalvo={aposSalvar} onCancelar={() => setModo({ tipo: "lista" })} />}

      {carga.estado === "carregando" && <p className="splash">Carregando...</p>}
      {carga.estado === "erro" && (
        <div className="aviso" role="alert">
          {carga.mensagem}{" "}
          <button type="button" className="lnk" onClick={() => setVersao((v) => v + 1)}>
            Tentar novamente
          </button>
        </div>
      )}

      {carga.estado === "ok" && (
        <div className="card">
          {itens.length === 0 && <p className="vazio">{MSG_AGENDA.vazio}</p>}
          <ul className="usuarios">
            {itens.map((a) => {
              const cancelado = a.situacao === "CANCELADO";
              return (
                <li key={a.id} className="row">
                  <div className={`grow ${cancelado ? "cancelado" : ""}`}>
                    <span className="t">{quando(a)}</span>
                    <span className="pills">
                      <span className={`pill ${a.tipo === "MEDICAO" ? "p-blue" : "p-ok"}`}>{ROTULO_TIPO[a.tipo]}</span>
                      {cancelado && <span className="pill p-bad">Cancelado</span>}
                    </span>
                    <span className="d">
                      <span>{a.cliente.nome}</span>
                    </span>
                    <span className="d">
                      <span>{a.endereco}</span>
                    </span>
                    {a.orcamento && <span className="d">Orçamento {a.orcamento.numero}</span>}
                    {a.observacao && <span className="d">{a.observacao}</span>}
                    {modo.tipo === "cancelar" && modo.a.id === a.id && (
                      <div className="confirma" role="alertdialog" aria-label="Confirmar cancelamento">
                        <p>Cancelar este compromisso? Ele fica registrado como cancelado e não poderá ser editado.</p>
                        {erro && (
                          <div className="erro" role="alert">
                            {erro}
                          </div>
                        )}
                        <div className="acoes-linha">
                          <button type="button" className="btn ghost" onClick={() => setModo({ tipo: "lista" })}>
                            Manter
                          </button>
                          <button type="button" className="btn perigo" disabled={cancelando} onClick={() => confirmarCancelamento(a)}>
                            {cancelando ? "Cancelando…" : "Cancelar compromisso"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                  {!cancelado && (
                    <div className="acoes">
                      <button type="button" className="lnk" onClick={() => abrir({ tipo: "editar", a })}>
                        Editar
                      </button>
                      <button type="button" className="lnk ruim" onClick={() => abrir({ tipo: "cancelar", a })}>
                        Cancelar compromisso
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </>
  );
}
