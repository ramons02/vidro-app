"use client";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { buscarClientes } from "@/lib/clientes/api";
import { ordenarPorNome, normalizarBusca } from "@/lib/clientes/normalizarBusca";
import { entregarArquivo } from "@/lib/entregarArquivo";
import { listarFornecedores } from "@/lib/fornecedores/api";
import {
  dadosDoTitular,
  eliminarTitular,
  listarSolicitacoes,
  MSG_PRIVACIDADE,
  PALAVRA_ELIMINACAO,
  registrarSolicitacao,
  ROTULO_FASE,
  ROTULO_TIPO,
  ROTULO_TITULAR,
  situacaoPrivacidade,
  type RelatorioTitular,
  type SituacaoPrivacidade,
  type Solicitacao,
  type TipoSolicitacao,
  type TitularTipo,
} from "@/lib/privacidade/api";
import { textoDaFalha } from "@/lib/recurso";
import { useOnline } from "@/lib/useOnline";

type Titular = { tipo: TitularTipo; id: number; nome: string };

function hojeLocal(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function dataBr(iso: string): string {
  const [a, m, d] = iso.slice(0, 10).split("-");
  return a && m && d ? `${d}/${m}/${a}` : iso;
}

function prazo(dias: number): string {
  if (dias < 0) return `Prazo vencido há ${-dias} ${-dias === 1 ? "dia" : "dias"}`;
  if (dias === 0) return "Vence hoje";
  return `${dias} ${dias === 1 ? "dia restante" : "dias restantes"}`;
}

const SECOES_RELATORIO: { chave: keyof Omit<RelatorioTitular, "cadastro">; rotulo: string }[] = [
  { chave: "orcamentos", rotulo: "Orçamentos" },
  { chave: "agendamentos", rotulo: "Agendamentos" },
  { chave: "contratos", rotulo: "Contratos" },
  { chave: "recibos", rotulo: "Recibos" },
  { chave: "lancamentos", rotulo: "Lançamentos" },
];

function resumoItem(i: Record<string, unknown>): string {
  return [i.id !== undefined ? `Nº ${String(i.id)}` : "", i.data ? dataBr(String(i.data)) : "", i.situacao ? String(i.situacao) : "", i.valor ? `R$ ${String(i.valor)}` : ""]
    .filter(Boolean)
    .join(" · ");
}

/**
 * Mais, Privacidade (HU-32, FR-018 a FR-021, FR-024): situação da chave, pedidos dos titulares com o prazo de 15 dias,
 * relatório de acesso e eliminação com confirmação digitada. Exige conexão e não guarda nada no aparelho.
 */
export default function Privacidade() {
  const id = useId();
  const online = useOnline();
  const [situacao, setSituacao] = useState<SituacaoPrivacidade | null>(null);
  const [pedidos, setPedidos] = useState<Solicitacao[] | null>(null);
  const [falhaCarga, setFalhaCarga] = useState("");
  const [aviso, setAviso] = useState("");
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const emAcao = useRef(false);

  const [tipoTitular, setTipoTitular] = useState<TitularTipo>("CLIENTE");
  const [termo, setTermo] = useState("");
  const [achados, setAchados] = useState<Titular[] | null>(null);
  const [titular, setTitular] = useState<Titular | null>(null);
  const [tipoPedido, setTipoPedido] = useState<TipoSolicitacao>("ACESSO");
  const [recebidaEm, setRecebidaEm] = useState(hojeLocal);
  const [relatorio, setRelatorio] = useState<RelatorioTitular | null>(null);
  const [eliminando, setEliminando] = useState(false);
  const [confirmacao, setConfirmacao] = useState("");

  const carregar = useCallback(async () => {
    const [s, p] = await Promise.all([situacaoPrivacidade(), listarSolicitacoes()]);
    if (!s.ok && s.tipo === "sessao") return expirarSessao(MSG.sessao);
    if (!p.ok && p.tipo === "sessao") return expirarSessao(MSG.sessao);
    if (s.ok && p.ok) {
      setSituacao(s.dados);
      setPedidos(p.dados ?? []);
      setFalhaCarga("");
    } else {
      setFalhaCarga(MSG_PRIVACIDADE.carregar);
    }
  }, []);

  useEffect(() => {
    if (!online) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void carregar();
  }, [online, carregar]);

  /** Roda uma ação do servidor com trava de duplo toque, aviso de conexão e tratamento de sessão. */
  async function agir<T>(pedido: () => Promise<import("@/lib/recurso").Resultado<T>>, aoSucesso: (dados: T, mensagem: string) => void) {
    if (emAcao.current) return;
    setAviso("");
    setErro("");
    if (!navigator.onLine) return setErro(MSG_PRIVACIDADE.semConexao);
    emAcao.current = true;
    setOcupado(true);
    const r = await pedido();
    if (r.ok) aoSucesso(r.dados, r.mensagem);
    else if (r.tipo === "sessao") expirarSessao(MSG.sessao);
    else setErro(textoDaFalha(r));
    emAcao.current = false;
    setOcupado(false);
  }

  function trocarTipo(t: TitularTipo) {
    setTipoTitular(t);
    setAchados(null);
    setTitular(null);
    setRelatorio(null);
    setEliminando(false);
  }

  async function buscar(e: React.FormEvent) {
    e.preventDefault();
    const t = termo.trim();
    if (t === "") return;
    await agir(
      async () => {
        if (tipoTitular === "CLIENTE") {
          const r = await buscarClientes(t, true);
          return r.ok ? { ...r, dados: (r.dados ?? []).map((c): Titular => ({ tipo: "CLIENTE", id: c.id, nome: c.nome })) } : r;
        }
        const r = await listarFornecedores();
        if (!r.ok) return r;
        const n = normalizarBusca(t);
        const lista = ordenarPorNome(r.dados ?? [])
          .filter((f) => normalizarBusca(f.nome).includes(n))
          .map((f): Titular => ({ tipo: "FORNECEDOR", id: f.id, nome: f.nome }));
        return { ...r, dados: lista };
      },
      (lista) => setAchados(lista),
    );
  }

  function selecionar(t: Titular) {
    setTitular(t);
    setRelatorio(null);
    setEliminando(false);
    setConfirmacao("");
    setAviso("");
    setErro("");
  }

  const exigeTitular = (): Titular | null => {
    if (!titular) {
      setErro(MSG_PRIVACIDADE.titular);
      return null;
    }
    return titular;
  };

  async function registrar() {
    const t = exigeTitular();
    if (!t) return;
    if (!recebidaEm) return setErro(MSG_PRIVACIDADE.data);
    await agir(
      () => registrarSolicitacao({ tipo: tipoPedido, titularTipo: t.tipo, titularId: t.id, recebidaEm }),
      (_d, m) => {
        setAviso(m || "Solicitação registrada.");
        void carregar();
      },
    );
  }

  async function gerarRelatorio() {
    const t = exigeTitular();
    if (!t) return;
    await agir(() => dadosDoTitular(t.tipo, t.id), (d) => setRelatorio(d));
  }

  async function baixar() {
    if (!relatorio || !titular) return;
    const blob = new Blob([JSON.stringify(relatorio, null, 2)], { type: "application/json" });
    await entregarArquivo(blob, `dados-do-titular-${titular.tipo.toLowerCase()}-${titular.id}.json`, false, "application/json");
  }

  async function eliminar() {
    const t = exigeTitular();
    if (!t || confirmacao !== PALAVRA_ELIMINACAO) return;
    await agir(
      () => eliminarTitular(t.tipo, t.id, recebidaEm || hojeLocal()),
      (d) => {
        setAviso(
          d.resultado === "ANONIMIZADO"
            ? `Dados anonimizados. Os registros fiscais ficam retidos até ${d.reterAte ? dataBr(d.reterAte) : "o fim do prazo de guarda"}.`
            : "Dados eliminados.",
        );
        setTitular(null);
        setAchados(null);
        setRelatorio(null);
        setEliminando(false);
        setConfirmacao("");
        void carregar();
      },
    );
  }

  return (
    <>
      <h2>Privacidade</h2>
      <p className="sub">Proteção dos dados pessoais conforme a LGPD</p>

      {!online && (
        <div className="aviso" role="status">
          {MSG_PRIVACIDADE.semConexao}
        </div>
      )}
      {online && falhaCarga && (
        <div className="erro" role="alert">
          {falhaCarga}{" "}
          <button type="button" className="lnk" onClick={() => void carregar()}>
            Tentar de novo
          </button>
        </div>
      )}
      {aviso && (
        <div className="aviso" role="status">
          {aviso}
        </div>
      )}
      {erro && (
        <div className="erro" role="alert">
          {erro}
        </div>
      )}

      <section className="card" aria-label="Situação da proteção dos dados">
        <h3>Chave de proteção</h3>
        {situacao ? (
          <>
            <dl className="dados">
              <dt>Identificador</dt>
              <dd>
                <b>{situacao.idChave}</b>
              </dd>
              <dt>Fase</dt>
              <dd>{ROTULO_FASE[situacao.fase] ?? situacao.fase}</dd>
              <dt>Pendentes</dt>
              <dd>{situacao.pendentesMigracao}</dd>
              <dt>Pedidos abertos</dt>
              <dd>{situacao.solicitacoesAbertas}</dd>
            </dl>
            <ul className="historico">
              {Object.entries(situacao.valoresPorChave).map(([k, n]) => (
                <li key={k}>{`${k}: ${n} valores`}</li>
              ))}
            </ul>
          </>
        ) : (
          <p className="vazio">{online ? "Carregando…" : MSG_PRIVACIDADE.semConexao}</p>
        )}
        <p className="sub">
          Guarde a chave em dois lugares independentes (gerenciador de senhas e cópia impressa em local seguro). Sem a chave, os dados protegidos não podem ser lidos
          de novo. Confira que este identificador é o mesmo da chave guardada.
        </p>
      </section>

      <section className="card" aria-label="Pedidos em aberto">
        <h3>Pedidos em aberto</h3>
        {pedidos === null ? (
          <p className="vazio">{online ? "Carregando…" : MSG_PRIVACIDADE.semConexao}</p>
        ) : pedidos.length === 0 ? (
          <p className="vazio">{MSG_PRIVACIDADE.semPedidos}</p>
        ) : (
          <ul className="historico">
            {pedidos.map((p) => (
              <li key={p.id}>
                <div className="grow">
                  <div className="t">{`${ROTULO_TIPO[p.tipo] ?? p.tipo} · ${ROTULO_TITULAR[p.titularTipo] ?? p.titularTipo} nº ${p.titularId}`}</div>
                  <div className="d">{`Recebido em ${dataBr(p.recebidaEm)}`}</div>
                </div>
                <span className={`pill ${p.diasRestantes < 0 ? "p-bad" : ""}`}>{prazo(p.diasRestantes)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card" aria-label="Titular dos dados">
        <h3>Titular dos dados</h3>
        <form onSubmit={(e) => void buscar(e)} noValidate>
          <div className="campo">
            <label htmlFor={`${id}-tipo-titular`}>Tipo do titular</label>
            <select id={`${id}-tipo-titular`} className="f" value={tipoTitular} onChange={(e) => trocarTipo(e.target.value as TitularTipo)}>
              <option value="CLIENTE">Cliente</option>
              <option value="FORNECEDOR">Fornecedor</option>
            </select>
          </div>
          <div className="campo">
            <label htmlFor={`${id}-termo`}>Buscar titular</label>
            <input
              id={`${id}-termo`}
              className="f"
              type="search"
              autoComplete="off"
              placeholder="Nome, telefone, e-mail ou documento"
              value={termo}
              onChange={(e) => setTermo(e.target.value)}
            />
          </div>
          <button type="submit" className="btn ghost" disabled={ocupado}>
            Buscar
          </button>
        </form>
        {achados && achados.length === 0 && <p className="vazio">Nenhum titular encontrado.</p>}
        {achados && achados.length > 0 && (
          <ul className="usuarios">
            {achados.map((t) => (
              <li key={`${t.tipo}-${t.id}`} className="row">
                <span className="grow t">{t.nome}</span>
                <button type="button" className="btn ghost" aria-label={`Selecionar ${t.nome}`} onClick={() => selecionar(t)}>
                  Selecionar
                </button>
              </li>
            ))}
          </ul>
        )}
        {titular && (
          <p className="detalhe-nome" role="status">
            {`${ROTULO_TITULAR[titular.tipo]}: ${titular.nome}`}
          </p>
        )}

        <h3>Registrar pedido</h3>
        <div className="grid2">
          <div className="campo">
            <label htmlFor={`${id}-tipo-pedido`}>Tipo do pedido</label>
            <select id={`${id}-tipo-pedido`} className="f" value={tipoPedido} onChange={(e) => setTipoPedido(e.target.value as TipoSolicitacao)}>
              <option value="ACESSO">Acesso aos dados</option>
              <option value="CORRECAO">Correção</option>
              <option value="ELIMINACAO">Eliminação</option>
            </select>
          </div>
          <div className="campo">
            <label htmlFor={`${id}-recebida`}>Recebido em</label>
            <input id={`${id}-recebida`} className="f" type="date" value={recebidaEm} onChange={(e) => setRecebidaEm(e.target.value)} />
          </div>
        </div>
        <p className="sub">O titular tem 15 dias para receber a resposta. O registro guarda só o tipo, o titular e as datas.</p>
        <div className="acoes-linha">
          <button type="button" className="btn" disabled={ocupado} onClick={() => void registrar()}>
            Registrar pedido
          </button>
          <button type="button" className="btn ghost" disabled={ocupado} onClick={() => void gerarRelatorio()}>
            Gerar relatório de acesso
          </button>
          <button
            type="button"
            className="btn ghost perigo-borda"
            disabled={ocupado}
            onClick={() => {
              if (exigeTitular()) {
                setErro("");
                setEliminando(true);
              }
            }}
          >
            Eliminar dados do titular
          </button>
        </div>

        {eliminando && titular && (
          <div className="confirma" role="alertdialog" aria-label="Confirmar eliminação">
            <p>
              Eliminar apaga os dados de {titular.nome} de forma definitiva. Se houver contrato, recibo, lançamento ou nota, os dados pessoais são anonimizados e os registros fiscais ficam retidos pelo prazo legal.
            </p>
            <div className="campo">
              <label htmlFor={`${id}-confirma`}>{`Digite ${PALAVRA_ELIMINACAO} para confirmar`}</label>
              <input id={`${id}-confirma`} className="f" autoComplete="off" value={confirmacao} onChange={(e) => setConfirmacao(e.target.value)} />
            </div>
            <div className="form-acoes">
              <button
                type="button"
                className="btn ghost"
                onClick={() => {
                  setEliminando(false);
                  setConfirmacao("");
                }}
              >
                Cancelar
              </button>
              <button type="button" className="btn perigo" disabled={ocupado || confirmacao !== PALAVRA_ELIMINACAO} onClick={() => void eliminar()}>
                Eliminar
              </button>
            </div>
          </div>
        )}
      </section>

      {relatorio && (
        <section className="card" aria-label="Relatório de acesso">
          <div className="detalhe-topo">
            <h3>Relatório de acesso</h3>
            <button type="button" className="lnk" onClick={() => setRelatorio(null)}>
              Fechar relatório
            </button>
          </div>
          {SECOES_RELATORIO.map(({ chave, rotulo }) => {
            const itens = relatorio[chave] ?? [];
            return (
              <div key={chave}>
                <p className="detalhe-nome">{`${rotulo}: ${itens.length}`}</p>
                {itens.length > 0 && (
                  <ul className="historico">
                    {itens.map((i, n) => (
                      <li key={n}>{resumoItem(i)}</li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
          <button type="button" className="btn" onClick={() => void baixar()}>
            Baixar arquivo
          </button>
        </section>
      )}
    </>
  );
}
