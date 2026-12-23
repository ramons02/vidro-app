"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao, notificar } from "@/lib/auth/sessao";
import { ordenarPorNome } from "@/lib/clientes/normalizarBusca";
import { formatarDecimal, formatarMoeda } from "@/lib/decimal";
import { alternarLinha, listarLinhas } from "@/lib/linhas/api";
import { MSG_LINHAS, type LinhaAluminio } from "@/lib/linhas/tipos";
import { textoDaFalha } from "@/lib/recurso";
import { useOnline } from "@/lib/useOnline";
import ConfirmarInativar from "./ConfirmarInativar";
import FormularioLinha from "./FormularioLinha";

type Painel = { tipo: "novo" } | { tipo: "editar"; id: number } | null;

/** Configuração das linhas de alumínio: lista em cartões, nova linha, edição, inativar e reativar. */
export default function ListaLinhas() {
  const online = useOnline();
  const [lista, setLista] = useState<LinhaAluminio[] | null>(null);
  const [falha, setFalha] = useState<{ rede: boolean; texto: string } | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [inativas, setInativas] = useState(false);
  const [painel, setPainel] = useState<Painel>(null);
  const [confirmando, setConfirmando] = useState<number | null>(null);
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const emAcao = useRef(false);

  const carregar = useCallback(async () => {
    const r = await listarLinhas();
    if (r.ok) {
      setLista(ordenarPorNome(r.dados ?? []));
      setFalha(null);
    } else if (r.tipo === "sessao") {
      return expirarSessao(MSG.sessao);
    } else {
      setFalha({ rede: r.tipo === "rede", texto: r.mensagem });
    }
    setCarregando(false);
  }, []);

  useEffect(() => {
    if (!online) return;
    // Primeira carga e retorno da conexão: busca a lista no servidor.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void carregar();
  }, [online, carregar]);

  useEffect(() => () => setPainel(null), []);

  async function alternar(l: LinhaAluminio) {
    if (emAcao.current) return;
    setAviso("");
    if (!navigator.onLine) return setAviso(MSG_LINHAS.semConexao);
    emAcao.current = true;
    setOcupado(true);
    const r = await alternarLinha(l.id);
    if (r.ok) {
      notificar(r.mensagem || (l.ativo ? "Linha inativada." : "Linha reativada."));
      setConfirmando(null);
      await carregar();
    } else if (r.tipo === "sessao") {
      expirarSessao(MSG.sessao);
    } else {
      setAviso(textoDaFalha(r));
    }
    emAcao.current = false;
    setOcupado(false);
  }

  const visiveis = (lista ?? []).filter((l) => inativas || l.ativo);
  const emEdicao = painel?.tipo === "editar" ? (lista ?? []).find((l) => l.id === painel.id) : undefined;

  return (
    <>
      <h2>Linhas de alumínio</h2>
      <p className="sub">Preço por metro, trespasse e desconto de cada linha</p>

      {!online && (
        <div className="aviso" role="status">
          {lista ? MSG_LINHAS.semConexao : MSG_LINHAS.semConexaoLista}
        </div>
      )}
      {online && falha && (
        <div className={falha.rede ? "aviso" : "erro"} role={falha.rede ? "status" : "alert"}>
          {falha.texto}{" "}
          <button type="button" className="lnk" onClick={() => void carregar()}>
            Tentar de novo
          </button>
        </div>
      )}
      {aviso && (
        <div className="erro" role="alert">
          {aviso}
        </div>
      )}

      <div className="two">
        <div className={`col1${painel ? " some-no-celular" : ""}`}>
          <label className="chk interruptor">
            <input type="checkbox" checked={inativas} onChange={(e) => setInativas(e.target.checked)} />
            Mostrar inativas
          </label>
          {carregando && !falha && online && (
            <p className="sub" role="status">
              Carregando linhas…
            </p>
          )}
          {lista && visiveis.length === 0 && (
            <div className="card">
              <p className="vazio">{lista.length === 0 ? MSG_LINHAS.vazia : "Nenhuma linha ativa."}</p>
            </div>
          )}
          {visiveis.map((l) => (
            <article key={l.id} className={`card linha${l.ativo ? "" : " inativo"}`} aria-label={l.nome}>
              <div className="linha-topo">
                <h3>{l.nome}</h3>
                {!l.ativo && <span className="pill p-bad">Inativa</span>}
              </div>
              <dl className="dados">
                <dt>Preço por metro</dt>
                <dd>{formatarMoeda(l.precoMetro)}</dd>
                <dt>Trespasse</dt>
                <dd>{formatarDecimal(l.trespasseCm, 1)} cm</dd>
                <dt>Desconto na altura</dt>
                <dd>{formatarDecimal(l.descontoAlturaCm, 1)} cm</dd>
              </dl>
              {confirmando === l.id ? (
                <ConfirmarInativar
                  nome={l.nome}
                  ocupado={ocupado}
                  onCancelar={() => setConfirmando(null)}
                  onInativar={() => void alternar(l)}
                />
              ) : (
                <div className="acoes-linha">
                  <button
                    type="button"
                    className="btn ghost"
                    disabled={ocupado}
                    aria-label={`Editar ${l.nome}`}
                    onClick={() => {
                      setAviso("");
                      setPainel({ tipo: "editar", id: l.id });
                    }}
                  >
                    Editar
                  </button>
                  {l.ativo ? (
                    <button
                      type="button"
                      className="btn ghost perigo-borda"
                      disabled={ocupado}
                      aria-label={`Remover ${l.nome}`}
                      onClick={() => {
                        setAviso("");
                        setConfirmando(l.id);
                      }}
                    >
                      Remover
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn ghost"
                      disabled={ocupado}
                      aria-label={`Reativar ${l.nome}`}
                      onClick={() => void alternar(l)}
                    >
                      Reativar
                    </button>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>

        <div className="col2">
          {painel?.tipo === "novo" && (
            <FormularioLinha
              existentes={lista ?? []}
              onCancelar={() => setPainel(null)}
              onSalvo={(_l, m) => {
                notificar(m || "Linha cadastrada.");
                setPainel(null);
                void carregar();
              }}
            />
          )}
          {painel?.tipo === "editar" && emEdicao && (
            <FormularioLinha
              key={emEdicao.id}
              linha={emEdicao}
              existentes={lista ?? []}
              onCancelar={() => setPainel(null)}
              onSalvo={(_l, m) => {
                notificar(m || "Linha atualizada.");
                setPainel(null);
                void carregar();
              }}
            />
          )}
          {!painel && (
            <button type="button" className="btn block" onClick={() => setPainel({ tipo: "novo" })}>
              + Nova linha
            </button>
          )}
        </div>
      </div>
    </>
  );
}
