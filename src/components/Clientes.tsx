"use client";
import { useCallback, useEffect, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao, notificar } from "@/lib/auth/sessao";
import { buscarClientes, listarClientes, MSG_CLIENTES, type Cliente } from "@/lib/clientes/api";
import { filtrarClientes, ordenarPorNome } from "@/lib/clientes/normalizarBusca";
import { mascararTelefoneLista } from "@/lib/clientes/telefone";
import { gravarCopiaClientes, lerCopiaClientes, mesclarComPendentes, type ClienteLocal } from "@/lib/offline/clientes";
import { useVersaoLocal } from "@/lib/offline/db";
import { useOnline } from "@/lib/useOnline";
import MarcaPendente from "./offline/MarcaPendente";
import ClienteDetalhe from "./ClienteDetalhe";
import ClienteForm from "./ClienteForm";
import AvisoCorrecao from "./AvisoCorrecao";

type Painel = { tipo: "novo" } | { tipo: "detalhe" | "editar"; id: number } | null;

/** Tela Clientes: lista com busca, cadastro, edição e detalhe. A base local offline é da HU-22. */
export default function Clientes() {
  const online = useOnline();
  const [lista, setLista] = useState<ClienteLocal[] | null>(null);
  const [falha, setFalha] = useState<{ rede: boolean; texto: string } | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [busca, setBusca] = useState("");
  const [desativados, setDesativados] = useState(false);
  const [painel, setPainel] = useState<Painel>(null);
  // Resultado da busca no servidor (por POST, o termo nunca vai na URL): vale só para o termo e o filtro com que foi pedido.
  const [achados, setAchados] = useState<{ termo: string; desativados: boolean; lista: ClienteLocal[] } | null>(null);
  const [correcao, setCorrecao] = useState(0);

  const carregar = useCallback(async () => {
    const copia = lerCopiaClientes();
    // Sem conexão: a lista vem da base local, só para leitura (HU-22, FR-005).
    if (!navigator.onLine) {
      if (copia) setLista(ordenarPorNome(copia.clientes));
      setCarregando(false);
      return;
    }
    const r = await listarClientes();
    if (r.ok) {
      const completa = mesclarComPendentes(r.dados ?? []);
      gravarCopiaClientes(completa);
      setLista(ordenarPorNome(completa));
      setFalha(null);
    } else if (r.tipo === "sessao") {
      return expirarSessao(MSG.sessao);
    } else {
      if (copia) setLista(ordenarPorNome(copia.clientes));
      setFalha({ rede: r.tipo === "rede", texto: r.mensagem });
    }
    setCarregando(false);
  }, []);

  useEffect(() => {
    // Primeira carga e mudança da conexão: busca a lista no servidor ou, sem conexão, na base local.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void carregar();
  }, [online, carregar]);

  // A base local mudou (cliente enviado ao servidor pela fila): a lista acompanha.
  const versaoLocal = useVersaoLocal();
  useEffect(() => {
    const copia = lerCopiaClientes();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (copia) setLista(ordenarPorNome(copia.clientes));
  }, [versaoLocal]);

  const termo = busca.trim();
  useEffect(() => {
    if (termo === "" || !online) return;
    let vivo = true;
    const t = setTimeout(() => {
      void buscarClientes(termo, desativados).then((r) => {
        if (!vivo) return;
        if (r.ok) setAchados({ termo, desativados, lista: ordenarPorNome(r.dados ?? []) });
        else if (r.tipo === "sessao") expirarSessao(MSG.sessao);
        else setAchados(null);
      });
    }, 300);
    return () => {
      vivo = false;
      clearTimeout(t);
    };
  }, [termo, desativados, online]);

  // O Next mantém a tela anterior oculta ao navegar: dados pessoais abertos não podem sobrar nela.
  useEffect(() => () => setPainel(null), []);

  const doServidor = termo !== "" && online && achados?.termo === termo && achados.desativados === desativados;
  const visiveis: ClienteLocal[] = doServidor
    ? achados.lista
    : filtrarClientes(
        (lista ?? []).filter((c) => desativados || c.ativo),
        busca,
      );
  const selecionado =
    painel && painel.tipo !== "novo" ? (lista ?? []).find((c) => c.id === painel.id) : undefined;

  return (
    <>
      <h2>Clientes</h2>
      <p className="sub">Cadastro seguro de clientes</p>

      {!online && (
        <div className="aviso" role="status">
          {lista ? MSG_CLIENTES.semConexao : MSG_CLIENTES.semConexaoLista}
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

      <div className="two">
        <div className={`col1${painel ? " some-no-celular" : ""}`}>
          <label htmlFor="busca-cliente" className="sr-only">
            Buscar cliente
          </label>
          <input
            id="busca-cliente"
            className="f busca"
            type="search"
            placeholder="Buscar por nome, telefone, e-mail ou documento"
            autoComplete="off"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
          <label className="chk interruptor">
            <input
              type="checkbox"
              checked={desativados}
              onChange={(e) => setDesativados(e.target.checked)}
            />
            Mostrar desativados
          </label>

          {carregando && !falha && online && (
            <p className="sub" role="status">
              Carregando clientes…
            </p>
          )}
          {lista && (
            <div className="card">
              {visiveis.length === 0 ? (
                <p className="vazio">{MSG_CLIENTES.nenhum}</p>
              ) : (
                <ul className="usuarios">
                  {visiveis.map((c) => (
                    <li key={c.id} className={`row${c.ativo ? "" : " inativo"}`}>
                      <button
                        type="button"
                        className="grow abrir"
                        aria-label={`Abrir ${c.nome}`}
                        onClick={() => {
                          setCorrecao(0);
                          setPainel({ tipo: "detalhe", id: c.id });
                        }}
                      >
                        <span className="t">{c.nome}</span>
                        <span className="d">
                          {[c.telefoneMascarado || mascararTelefoneLista(c.telefone), c.cidade ?? ""]
                            .filter(Boolean)
                            .join(" · ") || "Sem telefone nem cidade"}
                        </span>
                        {!c.ativo && <span className="pill p-bad">Desativado</span>}
                        <MarcaPendente visivel={!!c.pendente} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <div className="col2">
          {painel?.tipo === "novo" && (
            <ClienteForm
              onCancelar={() => setPainel(null)}
              onSalvo={(c, m) => {
                notificar(m || "Cliente cadastrado.");
                setPainel(null);
                void carregar();
              }}
            />
          )}
          {painel?.tipo === "editar" && selecionado && (
            <ClienteForm
              key={selecionado.id}
              cliente={selecionado}
              onCancelar={() => setPainel({ tipo: "detalhe", id: selecionado.id })}
              onSalvo={(c: Cliente, m) => {
                notificar(m || "Cliente atualizado.");
                setCorrecao(c.documentosJaEmitidos ?? 0);
                setPainel({ tipo: "detalhe", id: c.id });
                void carregar();
              }}
            />
          )}
          {painel?.tipo === "detalhe" && correcao > 0 && <AvisoCorrecao quantidade={correcao} />}
          {painel?.tipo === "detalhe" && selecionado && (
            <ClienteDetalhe
              key={selecionado.id}
              cliente={selecionado}
              onEditar={() => setPainel({ tipo: "editar", id: selecionado.id })}
              onFechar={() => setPainel(null)}
              onMudou={(m) => {
                notificar(m);
                void carregar();
              }}
              onRemovido={(m) => {
                notificar(m);
                setPainel(null);
                void carregar();
              }}
            />
          )}
          {!painel && (
            <button type="button" className="btn block" onClick={() => setPainel({ tipo: "novo" })}>
              + Novo cliente
            </button>
          )}
        </div>
      </div>
    </>
  );
}
