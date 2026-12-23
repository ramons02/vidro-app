"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { formatarPreco } from "@/lib/dinheiro";
import { listarOrcamentos, type FiltroStatus } from "@/lib/orcamentos/api";
import { combinaBusca, filtrarLista } from "@/lib/orcamentos/busca";
import { MSG_ORC } from "@/lib/orcamentos/entrada";
import { useVersaoLocal } from "@/lib/offline/db";
import { guardarLista, lerListaLocal, rascunhosLocaisPendentes } from "@/lib/orcamentos/listaLocal";
import { lerRascunhos } from "@/lib/orcamentos/local";
import type { ResumoOrcamento, StatusOrcamento } from "@/lib/orcamentos/tipos";
import { useOnline } from "@/lib/useOnline";
import MarcaPendente from "../offline/MarcaPendente";
import StatusPill from "./StatusPill";

const ATRASO_BUSCA_MS = 300;

const FILTROS: { valor: FiltroStatus; rotulo: string }[] = [
  { valor: "TODOS", rotulo: "Todos" },
  { valor: "RASCUNHO", rotulo: "Rascunho" },
  { valor: "ENVIADO", rotulo: "Enviado" },
  { valor: "APROVADO", rotulo: "Aprovado" },
  { valor: "RECUSADO", rotulo: "Recusado" },
];

const MSG_LISTA = {
  vazio: "Nenhum orçamento ainda. Toque em Novo orçamento para começar.",
  semResultado: "Nenhum orçamento encontrado.",
  dadosLocais: "Mostrando os dados guardados neste aparelho.",
  semLista: "Sem lista de orçamentos salva neste aparelho. Conecte-se uma vez para carregar.",
  falha: "Não foi possível carregar os orçamentos. Tente novamente.",
} as const;

/** Rota de cada orçamento conforme o status (FR-004): editor, proposta ou relatório. */
export function destinoDoOrcamento(r: Pick<ResumoOrcamento, "id" | "idLocal" | "status"> & { local?: boolean }): string {
  if (r.local || r.id === null) return `/sistema/orcamentos/${r.idLocal}`;
  const base = `/sistema/orcamentos/${r.id}`;
  const por: Record<StatusOrcamento, string> = {
    RASCUNHO: base,
    ENVIADO: `${base}/proposta`,
    APROVADO: `${base}/relatorio`,
    RECUSADO: `${base}/proposta`,
  };
  return por[r.status];
}

type Carga = "carregando" | "ok" | "local" | "semLista" | "falha";

/**
 * Tela Orçamentos (HU-15): lista com filtro por status, busca por cliente ou número e paginação de 20. Offline,
 * usa a última lista guardada; rascunhos criados offline aparecem no topo (HU-22).
 */
export default function ListaOrcamentos() {
  const online = useOnline();
  const [filtro, setFiltro] = useState<FiltroStatus>("TODOS");
  const [texto, setTexto] = useState("");
  const [busca, setBusca] = useState("");
  const [itens, setItens] = useState<ResumoOrcamento[]>([]);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(0);
  const [carga, setCarga] = useState<Carga>("carregando");
  const [maisOcupado, setMaisOcupado] = useState(false);
  const [locais, setLocais] = useState<ResumoOrcamento[]>([]);
  const [guardada, setGuardada] = useState<ResumoOrcamento[] | null>(null);
  const requisicao = useRef(0);
  useVersaoLocal();

  // A busca só consulta a API 300 ms depois da última tecla (FR-014).
  useEffect(() => {
    const t = setTimeout(() => setBusca(texto), ATRASO_BUSCA_MS);
    return () => clearTimeout(t);
  }, [texto]);

  const carregar = useCallback(async () => {
    const minha = ++requisicao.current;
    setLocais(rascunhosLocaisPendentes());
    const daCopia = () => {
      const copia = lerListaLocal();
      setGuardada(copia);
      setCarga(copia ? "local" : "semLista");
    };
    if (!online) return daCopia();
    setCarga("carregando");
    const r = await listarOrcamentos({ status: filtro, busca, pagina: 0 });
    if (minha !== requisicao.current) return;
    if (r.ok) {
      guardarLista(r.dados.itens);
      setItens(r.dados.itens);
      setTotal(r.dados.total);
      setPagina(0);
      setCarga("ok");
    } else if (r.tipo === "sessao") {
      expirarSessao(MSG.sessao);
    } else if (r.tipo === "rede") {
      daCopia();
    } else {
      setCarga("falha");
    }
  }, [online, filtro, busca]);

  useEffect(() => {
    // Primeira carga, mudança de filtro ou de busca e volta da conexão: consulta a lista.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void carregar();
  }, [carregar]);

  async function carregarMais() {
    if (maisOcupado) return;
    setMaisOcupado(true);
    const minha = requisicao.current;
    const r = await listarOrcamentos({ status: filtro, busca, pagina: pagina + 1 });
    setMaisOcupado(false);
    if (minha !== requisicao.current) return;
    if (r.ok) {
      guardarLista(r.dados.itens);
      setItens((atual) => [...atual, ...r.dados.itens]);
      setTotal(r.dados.total);
      setPagina(pagina + 1);
    } else if (r.tipo === "sessao") {
      expirarSessao(MSG.sessao);
    } else {
      setCarga("falha");
    }
  }

  const modoLocal = carga === "local" || carga === "semLista";
  const deApi = modoLocal ? filtrarLista(guardada ?? [], filtro, texto) : itens;
  const locaisVisiveis = locais.filter((r) => (filtro === "TODOS" || filtro === "RASCUNHO") && combinaBusca(r, texto));
  const visiveis = [...locaisVisiveis, ...deApi];
  // Orçamentos do servidor com edição ainda na fila (FR-011).
  const idsPendentes = new Set(lerRascunhos().filter((o) => !o.sincronizado && o.idServidor !== undefined).map((o) => o.idServidor));
  const semFiltro = filtro === "TODOS" && texto.trim() === "";
  const pronto = carga === "ok" || carga === "local";

  return (
    <>
      <h2>Orçamentos</h2>
      <p className="sub">Acompanhe o que está aberto, aprovado ou perdido</p>

      <Link href="/sistema/orcamentos/novo" className="btn block orc-novo">
        Novo orçamento
      </Link>

      {carga === "local" && (
        <div className="aviso" role="status">
          {MSG_LISTA.dadosLocais}
        </div>
      )}
      {carga === "semLista" && (
        <div className="aviso" role="status">
          {MSG_LISTA.semLista}
        </div>
      )}
      {carga === "falha" && (
        <div className="erro" role="alert">
          {MSG_LISTA.falha}{" "}
          <button type="button" className="lnk" onClick={() => void carregar()}>
            Tentar de novo
          </button>
        </div>
      )}

      <label htmlFor="busca-orcamento" className="sr-only">
        Buscar orçamento
      </label>
      <input
        id="busca-orcamento"
        className="f busca"
        type="search"
        placeholder="Buscar por cliente ou número"
        autoComplete="off"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
      />
      <div className="chips" role="group" aria-label="Status">
        {FILTROS.map((f) => (
          <button key={f.valor} type="button" className={f.valor === filtro ? "on" : ""} aria-pressed={f.valor === filtro} onClick={() => setFiltro(f.valor)}>
            {f.rotulo}
          </button>
        ))}
      </div>

      {carga === "carregando" && visiveis.length === 0 && (
        <p className="sub" role="status">
          Carregando orçamentos...
        </p>
      )}

      {(pronto || visiveis.length > 0) && (
        <div className="card">
          {visiveis.length === 0 ? (
            <p className="vazio">{semFiltro ? MSG_LISTA.vazio : MSG_LISTA.semResultado}</p>
          ) : (
            <ul className="usuarios">
              {visiveis.map((r) => (
                <li key={r.local ? `l-${r.idLocal}` : `s-${r.id}`} className="row">
                  <Link href={destinoDoOrcamento(r)} className="grow orc-linha">
                    <span className="orc-linha-topo">
                      <span className="orc-numero">{r.numeroFormatado ?? MSG_ORC.semNumero}</span>
                      <StatusPill status={r.status} />
                    </span>
                    <span className="t">{r.clienteNome}</span>
                    <span className="d">{r.descricao}</span>
                    <MarcaPendente variante="linha" visivel={!!r.local || (r.id !== null && idsPendentes.has(r.id))} />
                  </Link>
                  {r.valorTotal !== null && <span className="v">{formatarPreco(r.valorTotal)}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {carga === "ok" && itens.length < total && (
        <button type="button" className="btn ghost block" onClick={() => void carregarMais()} disabled={maisOcupado}>
          Carregar mais
        </button>
      )}
    </>
  );
}
