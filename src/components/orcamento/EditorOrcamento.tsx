"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { buscarOrcamento } from "@/lib/orcamentos/api";
import { areaParaExibicao, type ResultadoOrcamento } from "@/lib/orcamentos/calculo";
import { carregarCatalogo, type Catalogo } from "@/lib/orcamentos/catalogo";
import { lerPercentual, lerValidade, MSG_ORC } from "@/lib/orcamentos/entrada";
import { gravarRascunho, itemVazio, lerRascunho, removerItemLocal } from "@/lib/orcamentos/local";
import { montarResumo } from "@/lib/orcamentos/resumo";
import { sincronizar } from "@/lib/orcamentos/sincronia";
import type { ItemLocal, OrcamentoDTO, OrcamentoLocal, StatusOrcamento } from "@/lib/orcamentos/tipos";
import { useOnline } from "@/lib/useOnline";
import CamposOrcamento, { type DadosCampos, type ErrosCampos } from "./CamposOrcamento";
import ItemVidro from "./ItemVidro";
import ResumoOrcamento from "./ResumoOrcamento";

/** Pausa de edição que dispara o salvamento automático (FR-005). */
export const PAUSA_MS = 500;

const ROTULO_STATUS: Record<StatusOrcamento, string> = {
  RASCUNHO: "Rascunho",
  ENVIADO: "Enviado",
  APROVADO: "Aprovado",
  RECUSADO: "Recusado",
};

/** Rascunho a partir do orçamento do servidor, para abrir em leitura um orçamento que não está no aparelho. */
function doServidor(d: OrcamentoDTO): OrcamentoLocal {
  return {
    idLocal: d.idLocal,
    idServidor: d.id,
    versao: d.versao,
    numeroFormatado: d.numeroFormatado,
    status: d.status,
    clienteId: d.clienteId,
    clienteNome: d.clienteNome,
    descricao: d.descricao,
    percentualInstalacao: d.percentualInstalacao,
    validadeDias: String(d.validadeDias),
    itens: d.itens.map((i) => ({
      idLocal: `${d.idLocal}-${i.id}`,
      idServidor: i.id,
      tipo: "VIDRO",
      materialId: i.materialId,
      larguraCm: i.larguraCm.replace(".", ","),
      alturaCm: i.alturaCm.replace(".", ","),
      quantidade: String(i.quantidade),
    })),
    sincronizado: true,
    ultimaAlteracao: d.atualizadoEm,
    servidor: d,
  };
}

function totaisDoServidor(d: OrcamentoDTO): ResultadoOrcamento {
  return {
    areaTotal: d.areaTotalM2,
    areaTotalExibicao: areaParaExibicao(d.areaTotalM2),
    valorItens: d.valorItens,
    instalacao: d.valorInstalacao,
    total: d.valorTotal,
  };
}

/** Motivo que impede o envio: cliente ou tipo de vidro inativo. Vazio quando nada impede. */
function bloqueioDe(o: OrcamentoLocal, c: Catalogo | null): string {
  if (!c) return "";
  if (o.clienteId !== null && c.clientes.some((x) => x.id === o.clienteId && !x.ativo)) return MSG_ORC.clienteInativo;
  if (o.itens.some((i) => c.materiais.some((m) => m.id === i.materialId && !m.ativo))) return MSG_ORC.materialInativo;
  return "";
}

type Carga = { estado: "carregando" } | { estado: "naoEncontrado" } | { estado: "ok" };

/**
 * Orçamento com itens de vidro (HU-11): edição com resumo recalculado no aparelho, salvamento a cada pausa e ao sair,
 * e envio ao servidor sem duplicar quando há conexão. Fora de Rascunho abre só para leitura.
 */
export default function EditorOrcamento({ referencia }: { referencia: string }) {
  const online = useOnline();
  const [carga, setCarga] = useState<Carga>({ estado: "carregando" });
  const [orc, setOrc] = useState<OrcamentoLocal | null>(null);
  const [catalogo, setCatalogo] = useState<Catalogo | null>(null);
  const [aviso, setAviso] = useState("");
  const [falha, setFalha] = useState("");
  const [enviadoUmaVez, setEnviadoUmaVez] = useState(false);
  const atual = useRef<OrcamentoLocal | null>(null);
  const sujo = useRef(false);
  const temporizador = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const catalogoRef = useRef<Catalogo | null>(null);
  const onlineRef = useRef(online);

  useEffect(() => {
    onlineRef.current = online;
    catalogoRef.current = catalogo;
  }, [online, catalogo]);

  // Abre o rascunho do aparelho; sem ele, e com conexão, busca o orçamento no servidor.
  useEffect(() => {
    let vivo = true;
    (async () => {
      const local = lerRascunho(referencia);
      if (local) {
        atual.current = local;
        if (vivo) {
          setOrc(local);
          setCarga({ estado: "ok" });
        }
        return;
      }
      if (/^\d+$/.test(referencia) && navigator.onLine) {
        const r = await buscarOrcamento(Number(referencia));
        if (!vivo) return;
        if (r.ok && r.dados) {
          const o = doServidor(r.dados);
          gravarRascunho(o);
          atual.current = o;
          setOrc(o);
          setCarga({ estado: "ok" });
          return;
        }
        if (!r.ok && r.tipo === "sessao") return expirarSessao(MSG.sessao);
      }
      if (vivo) setCarga({ estado: "naoEncontrado" });
    })();
    return () => {
      vivo = false;
    };
  }, [referencia]);

  useEffect(() => {
    let vivo = true;
    void carregarCatalogo().then((r) => {
      if (!vivo) return;
      if (r.estado === "sessao") return expirarSessao(MSG.sessao);
      setCatalogo(r.catalogo);
    });
    return () => {
      vivo = false;
    };
  }, [online]);

  /** Aplica no estado e no rascunho local o que o servidor confirmou, sem perder o que foi digitado depois. */
  const aplicarResultado = useCallback((id: string) => {
    const salvo = lerRascunho(id);
    const prev = atual.current;
    if (!salvo || !prev) return;
    const fundido: OrcamentoLocal = {
      ...prev,
      idServidor: salvo.idServidor,
      versao: salvo.versao,
      numeroFormatado: salvo.numeroFormatado,
      status: salvo.status,
      servidor: salvo.servidor,
      itens: prev.itens.map((it) => ({ ...it, idServidor: salvo.itens.find((x) => x.idLocal === it.idLocal)?.idServidor ?? it.idServidor })),
      sincronizado: salvo.sincronizado && prev.ultimaAlteracao === salvo.ultimaAlteracao,
    };
    atual.current = fundido;
    gravarRascunho(fundido);
    setOrc(fundido);
  }, []);

  const enviar = useCallback(
    async (id: string) => {
      // Se algo mudar durante o envio, repete (no máximo 3 vezes); o salvamento automático cobre o resto.
      for (let tentativa = 0; tentativa < 3; tentativa++) {
        const o = atual.current;
        if (!o || o.status !== "RASCUNHO" || !onlineRef.current) return;
        if (bloqueioDe(o, catalogoRef.current)) return;
        const r = await sincronizar(id);
        aplicarResultado(id);
        if (r.estado === "sessao") return expirarSessao(MSG.sessao);
        if (r.estado === "falha" || r.estado === "somenteLeitura") {
          setFalha(r.mensagem);
          return;
        }
        if (r.estado !== "sincronizado") return;
        setFalha("");
        setAviso(r.conflito ? MSG_ORC.conflito : "");
        const depois = atual.current;
        if (!depois || depois.sincronizado || sujo.current) return;
      }
    },
    [aplicarResultado],
  );

  /** Guarda no aparelho agora e, havendo conexão, envia ao servidor. */
  const salvarAgora = useCallback(
    (enviarDepois = true) => {
      clearTimeout(temporizador.current);
      const o = atual.current;
      if (!o) return;
      if (sujo.current) {
        gravarRascunho(o);
        sujo.current = false;
      }
      if (enviarDepois && !o.sincronizado) void enviar(o.idLocal);
    },
    [enviar],
  );

  // Primeira abertura, catálogo carregado e retorno da conexão: envia o que estiver pendente.
  useEffect(() => {
    if (carga.estado !== "ok" || !catalogo || !online) return;
    const o = atual.current;
    if (o && o.status === "RASCUNHO" && !o.sincronizado) void enviar(o.idLocal);
  }, [carga.estado, catalogo, online, enviar]);

  // Ao sair da tela ou esconder o aplicativo, guarda na hora.
  useEffect(() => {
    const aoEsconder = () => {
      if (document.visibilityState === "hidden") salvarAgora();
    };
    const aoSair = () => salvarAgora();
    document.addEventListener("visibilitychange", aoEsconder);
    window.addEventListener("pagehide", aoSair);
    return () => {
      document.removeEventListener("visibilitychange", aoEsconder);
      window.removeEventListener("pagehide", aoSair);
      salvarAgora();
    };
  }, [salvarAgora]);

  function alterar(fn: (o: OrcamentoLocal) => OrcamentoLocal) {
    const o = atual.current;
    if (!o || o.status !== "RASCUNHO") return;
    const novo = { ...fn(o), sincronizado: false, ultimaAlteracao: new Date().toISOString() };
    atual.current = novo;
    sujo.current = true;
    setOrc(novo);
    clearTimeout(temporizador.current);
    temporizador.current = setTimeout(() => salvarAgora(), PAUSA_MS);
  }

  const materiais = useMemo(() => catalogo?.materiais ?? [], [catalogo]);
  const precoDe = useCallback(
    (id: number | null) => (id === null ? null : (materiais.find((m) => m.id === id)?.preco ?? null)),
    [materiais],
  );
  const resumo = useMemo(
    () => (orc ? montarResumo(orc.itens, orc.percentualInstalacao, precoDe) : null),
    [orc, precoDe],
  );

  if (carga.estado === "carregando") return <p className="splash">Carregando...</p>;
  if (carga.estado === "naoEncontrado" || !orc || !resumo) {
    return (
      <>
        <h2>Orçamento</h2>
        <div className="aviso" role="status">
          {MSG_ORC.naoEncontrado}
        </div>
        <Link href="/sistema/orcamentos/novo" className="btn block">
          Novo orçamento
        </Link>
      </>
    );
  }

  const leitura = orc.status !== "RASCUNHO";
  const srv = orc.sincronizado && orc.servidor && orc.servidor.itens.length === orc.itens.length ? orc.servidor : null;
  const totais = srv ? totaisDoServidor(srv) : resumo.totais;
  const percentualMostrado = srv ? srv.percentualInstalacao : lerPercentual(orc.percentualInstalacao).ok ? (lerPercentual(orc.percentualInstalacao) as { valor: string }).valor : "0.00";
  const clienteInativo = orc.clienteId !== null && (catalogo?.clientes.some((c) => c.id === orc.clienteId && !c.ativo) ?? false);
  const bloqueado = bloqueioDe(orc, catalogo);

  const errosCampos: ErrosCampos = {};
  if (enviadoUmaVez || orc.descricao !== "" || orc.clienteId !== null) {
    if (orc.clienteId === null) errosCampos.clienteId = MSG_ORC.cliente;
    if (orc.descricao.trim() === "") errosCampos.descricao = MSG_ORC.descricao;
  }
  const p = lerPercentual(orc.percentualInstalacao);
  if (!p.ok) errosCampos.percentualInstalacao = p.mensagem;
  const v = lerValidade(orc.validadeDias);
  if (!v.ok) errosCampos.validadeDias = v.mensagem;

  const dados: DadosCampos = {
    clienteId: orc.clienteId,
    descricao: orc.descricao,
    percentualInstalacao: orc.percentualInstalacao,
    validadeDias: orc.validadeDias,
  };

  return (
    <>
      <div className="orc-topo">
        <h2>
          Orçamento <span className="orc-numero">{orc.numeroFormatado ?? MSG_ORC.semNumero}</span>
        </h2>
        <div className="pills">
          <span className={`pill ${leitura ? "p-blue" : "p-ok"}`}>{ROTULO_STATUS[orc.status]}</span>
          {!orc.sincronizado && <span className="pill p-warn">{MSG_ORC.aguardando}</span>}
        </div>
      </div>
      {!online && !leitura && (
        <div className="aviso" role="status">
          {MSG_ORC.semConexao}
        </div>
      )}
      {leitura && (
        <div className="aviso" role="status">
          {MSG_ORC.somenteLeitura}
        </div>
      )}
      {aviso && (
        <div className="aviso" role="status">
          {aviso}
        </div>
      )}
      {falha && (
        <div className="erro" role="alert">
          {falha}
        </div>
      )}
      {catalogo?.semVidros && (
        <div className="aviso" role="status">
          Sem lista de vidros salva neste aparelho. Conecte-se uma vez para ver os preços.
        </div>
      )}
      {bloqueado && !leitura && (
        <div className="aviso" role="status">
          {bloqueado === MSG_ORC.clienteInativo
            ? "Troque o cliente inativo para enviar o orçamento."
            : "Troque o tipo de vidro inativo para enviar o orçamento."}
        </div>
      )}

      <CamposOrcamento
        dados={dados}
        erros={errosCampos}
        clientes={catalogo?.clientes.filter((c) => c.ativo) ?? []}
        clienteNome={orc.clienteNome}
        clienteInativo={clienteInativo}
        desabilitado={leitura}
        onAlterar={(parcial) => {
          const { clienteNome, ...resto } = parcial;
          setEnviadoUmaVez(true);
          alterar((o) => ({ ...o, ...resto, ...(clienteNome !== undefined ? { clienteNome } : {}) }));
        }}
        onSair={() => setEnviadoUmaVez(true)}
      />

      {orc.itens.map((item, i) => (
        <ItemVidro
          key={item.idLocal}
          indice={i}
          item={item}
          vidros={catalogo?.vidros ?? []}
          material={materiais.find((m) => m.id === item.materialId) ?? null}
          erros={resumo.itens[i].erros}
          area={srv ? srv.itens[i].areaM2 : resumo.itens[i].area}
          valor={srv ? srv.itens[i].valorItem : resumo.itens[i].valor}
          podeRemover={orc.itens.length > 1}
          somenteLeitura={leitura}
          onAlterar={(parcial) =>
            alterar((o) => ({ ...o, itens: o.itens.map((x) => (x.idLocal === item.idLocal ? ({ ...x, ...parcial } as ItemLocal) : x)) }))
          }
          onRemover={() => alterar((o) => removerItemLocal(o, item.idLocal))}
        />
      ))}
      {!leitura && (
        <button
          type="button"
          className="btn ghost block"
          onClick={() =>
            alterar((o) => {
              const ultimo = o.itens[o.itens.length - 1];
              return { ...o, itens: [...o.itens, itemVazio(ultimo?.materialId ?? catalogo?.vidros[0]?.id ?? null)] };
            })
          }
        >
          + Adicionar item
        </button>
      )}

      <ResumoOrcamento totais={totais} percentual={percentualMostrado} />
    </>
  );
}
