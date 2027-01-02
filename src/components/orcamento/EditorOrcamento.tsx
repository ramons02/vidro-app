"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { buscarOrcamento } from "@/lib/orcamentos/api";
import { areaParaExibicao, type ResultadoOrcamento } from "@/lib/orcamentos/calculo";
import { escolhasPadrao, carregarParametros, type Parametros } from "@/lib/orcamentos/parametros";
import { carregarCatalogo, type Catalogo } from "@/lib/orcamentos/catalogo";
import { lerPercentual, lerValidade, MSG_ORC } from "@/lib/orcamentos/entrada";
import { gravarRascunho, itemVazio, lerRascunho, removerItemLocal, trocarTipoItem } from "@/lib/orcamentos/local";
import { montarResumo } from "@/lib/orcamentos/resumo";
import { MSG_PARAMETROS } from "@/lib/orcamentos/parametros";
import { doServidor } from "@/lib/orcamentos/servidor";
import { sincronizar } from "@/lib/orcamentos/sincronia";
import type { EsquadriaLocal, ItemDTO, ItemLocal, OrcamentoDTO, OrcamentoLocal, StatusOrcamento, TipoItem } from "@/lib/orcamentos/tipos";
import { useVersaoLocal } from "@/lib/offline/db";
import { useOnline } from "@/lib/useOnline";
import CamposOrcamento, { type DadosCampos, type ErrosCampos } from "./CamposOrcamento";
import ItemEsquadria, { RodapeEsquadria, type ExibicaoEsquadria } from "./ItemEsquadria";
import MarcaPendente from "../offline/MarcaPendente";
import ItemVidro from "./ItemVidro";
import { EscolhaModelo, EscolhaProduto } from "./EscolhaProduto";
import MaqueteItem, { precarregar3d } from "./MaqueteItem";
import { faltaProduto, filtrarPorProduto, msgEscolhaProduto, produtoDaTipologia } from "@/lib/orcamentos/produtos";
import { tipoDocumentoDe } from "@/lib/orcamentos/notaFiscal";
import SolicitarNotaRemota from "./SolicitarNotaRemota";
import ResumoOrcamento from "./ResumoOrcamento";

/** Pausa de edição que dispara o salvamento automático (FR-005). */
export const PAUSA_MS = 500;

const ROTULO_STATUS: Record<StatusOrcamento, string> = {
  RASCUNHO: "Rascunho",
  ENVIADO: "Enviado",
  APROVADO: "Aprovado",
  RECUSADO: "Recusado",
};

function totaisDoServidor(d: OrcamentoDTO): ResultadoOrcamento {
  return {
    areaTotal: d.areaTotalM2,
    areaTotalExibicao: areaParaExibicao(d.areaTotalM2),
    valorItens: d.valorItens,
    instalacao: d.valorInstalacao,
    desconto: d.desconto ?? "0.00",
    total: d.valorTotal,
  };
}

/** Motivo que impede o envio: cliente, tipo de vidro, tipologia ou linha inativos. Vazio quando nada impede. */
function bloqueioDe(o: OrcamentoLocal, c: Catalogo | null, p: Parametros | null): string {
  if (c) {
    if (o.clienteId !== null && c.clientes.some((x) => x.id === o.clienteId && !x.ativo)) return MSG_ORC.clienteInativo;
    if (o.itens.some((i) => c.materiais.some((m) => m.id === i.materialId && !m.ativo))) return MSG_ORC.materialInativo;
  }
  if (p) {
    for (const i of o.itens) {
      if (i.tipo !== "ESQUADRIA" || !i.esquadria) continue;
      if (i.esquadria.tipologiaId !== null && !p.tipologias.some((t) => t.id === i.esquadria?.tipologiaId)) return MSG_PARAMETROS.tipologiaInvalida;
      if (i.esquadria.linhaId !== null && !p.linhas.some((l) => l.id === i.esquadria?.linhaId && l.ativo)) return MSG_PARAMETROS.linhaInativa;
    }
  }
  return "";
}

/** Valores mostrados no item de esquadria quando o servidor já gravou o item. */
function exibicaoDoServidor(i: ItemDTO): ExibicaoEsquadria | null {
  if (!i.esquadria) return null;
  return {
    cortes: i.esquadria.cortes.map((c) => ({ peca: c.peca, quantidade: c.quantidade, medidaCm: c.medidaCm, anguloGraus: c.anguloGraus })),
    perfilTotalExibicao: areaParaExibicao(i.esquadria.perfilTotalM),
    valorPerfil: i.esquadria.valorPerfil,
    valorVidro: i.valorVidro,
    linhaNome: i.esquadria.linhaNome,
    corNome: i.esquadria.corNome,
  };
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
  const [parametros, setParametros] = useState<Parametros | null>(null);
  const [aviso, setAviso] = useState("");
  const [falha, setFalha] = useState("");
  const [enviadoUmaVez, setEnviadoUmaVez] = useState(false);
  const atual = useRef<OrcamentoLocal | null>(null);
  const sujo = useRef(false);
  const temporizador = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const catalogoRef = useRef<Catalogo | null>(null);
  const parametrosRef = useRef<Parametros | null>(null);
  const onlineRef = useRef(online);
  const resumoRef = useRef<ReturnType<typeof montarResumo> | null>(null);
  /** Item em edição: o único com a maquete 3D (HU-36). */
  const [ativo, setAtivo] = useState<string | null>(null);

  useEffect(() => {
    if (online) precarregar3d();
  }, [online]);

  useEffect(() => {
    onlineRef.current = online;
    catalogoRef.current = catalogo;
    parametrosRef.current = parametros;
  }, [online, catalogo, parametros]);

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
        if (bloqueioDe(o, catalogoRef.current, parametrosRef.current)) return;
        const r = await sincronizar(id);
        if (r.estado === "descartada") {
          // A edição perdeu o conflito: a cópia ficou guardada no aviso e o orçamento volta ao estado do servidor.
          const salvo = lerRascunho(id);
          if (salvo) {
            atual.current = salvo;
            sujo.current = false;
            setOrc(salvo);
          }
          setFalha("");
          setAviso("");
          return;
        }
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
        // Guarda o total calculado no aparelho: o servidor avisa se recalcular diferente (FR-019).
        const previa = resumoRef.current?.totais.total;
        gravarRascunho(previa ? { ...o, valorTotalPrevia: previa } : o);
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
    if (!o || o.status !== "RASCUNHO" || o.sincronizado) return;
    // Com esquadria, espera as tipologias e linhas chegarem para conferir se ainda estão ativas.
    if (o.itens.some((i) => i.tipo === "ESQUADRIA") && !parametros) return;
    void enviar(o.idLocal);
  }, [carga.estado, catalogo, parametros, online, enviar]);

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

  const alterar = useCallback(
    (fn: (o: OrcamentoLocal) => OrcamentoLocal) => {
      const o = atual.current;
      if (!o || o.status !== "RASCUNHO") return;
      const novo = { ...fn(o), sincronizado: false, ultimaAlteracao: new Date().toISOString() };
      atual.current = novo;
      sujo.current = true;
      setOrc(novo);
      clearTimeout(temporizador.current);
      temporizador.current = setTimeout(() => salvarAgora(), PAUSA_MS);
    },
    [salvarAgora],
  );

  // Esquadria: tipologias, linhas e cores vêm da rede quando há conexão (e ficam guardadas no aparelho para o uso sem
  // conexão) ou do aparelho quando o orçamento já tem esquadria.
  const temEsquadria = orc?.itens.some((i) => i.tipo === "ESQUADRIA") ?? false;
  useEffect(() => {
    if (!temEsquadria && !online) return;
    let vivo = true;
    void carregarParametros().then((r) => {
      if (!vivo) return;
      if (r.estado === "sessao") return expirarSessao(MSG.sessao);
      setParametros(r.parametros);
    });
    return () => {
      vivo = false;
    };
  }, [temEsquadria, online]);

  // Item de esquadria sem escolhas completas: completa com a tipologia, a linha e a cor padrão.
  useEffect(() => {
    const o = atual.current;
    if (!parametros || !o || o.status !== "RASCUNHO") return;
    const incompleto = (i: ItemLocal) =>
      i.tipo === "ESQUADRIA" && (!i.esquadria || i.esquadria.tipologiaId === null || i.esquadria.linhaId === null || i.esquadria.corId === null);
    const completar = (i: ItemLocal) => escolhasPadrao(i.esquadria, filtrarPorProduto(parametros, i.produto, i.folhas));
    // Só altera se houver o que preencher: produto sem tipologia fica em branco.
    if (!o.itens.some((i) => incompleto(i) && JSON.stringify(completar(i)) !== JSON.stringify(i.esquadria))) return;
    alterar((x) => ({ ...x, itens: x.itens.map((i) => (incompleto(i) ? { ...i, esquadria: completar(i) } : i)) }));
  }, [parametros, orc, alterar]);

  const materiais = useMemo(() => catalogo?.materiais ?? [], [catalogo]);
  const precoDe = useCallback(
    (id: number | null) => (id === null ? null : (materiais.find((m) => m.id === id)?.preco ?? null)),
    [materiais],
  );
  const resumo = useMemo(
    () => (orc ? montarResumo(orc.itens, orc.percentualInstalacao, precoDe, parametros, orc.desconto ?? "") : null),
    [orc, precoDe, parametros],
  );

  useEffect(() => {
    resumoRef.current = resumo;
  }, [resumo]);

  // A sincronização em segundo plano pode ter aplicado o número oficial ou substituído o rascunho por causa de um
  // conflito: a tela acompanha a base local, sem apagar o que a pessoa está digitando.
  const versaoLocal = useVersaoLocal();
  useEffect(() => {
    const o = atual.current;
    if (!o) return;
    const salvo = lerRascunho(o.idLocal);
    if (!salvo) return;
    if (sujo.current) {
      // Digitando agora: só os dados do servidor entram, para o próximo salvamento partir da versão certa.
      if (salvo.idServidor === o.idServidor && salvo.versao === o.versao) return;
      const fundido: OrcamentoLocal = {
        ...o,
        idServidor: salvo.idServidor,
        versao: salvo.versao,
        numeroFormatado: salvo.numeroFormatado,
        servidor: salvo.servidor,
        itens: o.itens.map((it) => ({ ...it, idServidor: salvo.itens.find((x) => x.idLocal === it.idLocal)?.idServidor ?? it.idServidor })),
      };
      atual.current = fundido;
      setOrc(fundido);
      return;
    }
    if (salvo.versao !== o.versao || salvo.idServidor !== o.idServidor || salvo.sincronizado !== o.sincronizado || salvo.status !== o.status || salvo.ultimaAlteracao !== o.ultimaAlteracao) {
      atual.current = salvo;
      setOrc(salvo);
    }
  }, [versaoLocal]);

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
  const bloqueado = bloqueioDe(orc, catalogo, parametros);

  const errosCampos: ErrosCampos = {};
  if (enviadoUmaVez || orc.descricao !== "" || orc.clienteId !== null) {
    if (orc.clienteId === null) errosCampos.clienteId = MSG_ORC.cliente;
    if (orc.descricao.trim() === "") errosCampos.descricao = MSG_ORC.descricao;
  }
  const p = lerPercentual(orc.percentualInstalacao);
  if (!p.ok) errosCampos.percentualInstalacao = p.mensagem;
  const v = lerValidade(orc.validadeDias);
  if (!v.ok) errosCampos.validadeDias = v.mensagem;
  if (resumo.descontoErro) errosCampos.desconto = resumo.descontoErro;

  const dados: DadosCampos = {
    clienteId: orc.clienteId,
    descricao: orc.descricao,
    percentualInstalacao: orc.percentualInstalacao,
    validadeDias: orc.validadeDias,
    desconto: orc.desconto ?? "",
    formaPagamento: orc.formaPagamento ?? null,
    solicitarNf: orc.solicitarNf === true,
  };
  const tipoDoc = tipoDocumentoDe(orc.clienteId, catalogo?.clientes ?? []);

  return (
    <>
      <div className="orc-topo">
        <h2>
          Orçamento <span className="orc-numero">{orc.numeroFormatado ?? MSG_ORC.semNumero}</span>
        </h2>
        <div className="pills">
          <span className={`pill ${leitura ? "p-blue" : "p-ok"}`}>{ROTULO_STATUS[orc.status]}</span>
          <MarcaPendente visivel={!orc.sincronizado} />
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
            : bloqueado === MSG_ORC.materialInativo
            ? "Troque o tipo de vidro inativo para enviar o orçamento."
            : "Troque a tipologia ou a linha inativa para enviar o orçamento."}
        </div>
      )}

      <Link href={`/sistema/orcamentos/${orc.idLocal}/proposta`} className="btn ghost block">
        Ver proposta
      </Link>
      {leitura && orc.status !== "RECUSADO" && orc.idServidor !== undefined && (
        <SolicitarNotaRemota key={`${orc.idServidor}-${tipoDoc ?? ""}`} idServidor={orc.idServidor} inicial={orc.servidor?.solicitarNf ?? orc.solicitarNf} tipoDocumento={tipoDoc} />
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

      {!leitura &&
        orc.itens.map((item, i) =>
          faltaProduto(item) ? (
            <div key={item.idLocal} className="aviso" role="status">
              {msgEscolhaProduto(i + 1)}
            </div>
          ) : null,
        )}
      {orc.itens.map((item, i) => {
        const dtoItem = srv ? srv.itens[i] : null;
        const mudarItem = (fn: (x: ItemLocal) => ItemLocal) => {
          setAtivo(item.idLocal);
          alterar((o) => ({ ...o, itens: o.itens.map((x) => (x.idLocal === item.idLocal ? fn(x) : x)) }));
        };
        const tipologia = parametros?.tipologias.find((t) => t.id === item.esquadria?.tipologiaId);
        const produto = item.produto || (item.tipo === "ESQUADRIA" && tipologia ? produtoDaTipologia(tipologia.modelo) : item.produto);
        const ativoAqui = (orc.itens.some((x) => x.idLocal === ativo) ? ativo : orc.itens[0].idLocal) === item.idLocal;
        const exibicao: ExibicaoEsquadria | null =
          item.tipo !== "ESQUADRIA"
            ? null
            : dtoItem
              ? exibicaoDoServidor(dtoItem)
              : resumo.itens[i].esquadria
                ? {
                    cortes: resumo.itens[i].esquadria.cortes,
                    perfilTotalExibicao: resumo.itens[i].esquadria.perfilTotalExibicao,
                    valorPerfil: resumo.itens[i].esquadria.valorPerfil,
                    valorVidro: resumo.itens[i].esquadria.valorVidro,
                    linhaNome: parametros?.linhas.find((l) => l.id === item.esquadria?.linhaId)?.nome ?? "",
                    corNome: parametros?.cores.find((c) => c.id === item.esquadria?.corId)?.nome ?? "",
                  }
                : null;
        return (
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
          onAlterar={(parcial) => mudarItem((x) => ({ ...x, ...parcial }) as ItemLocal)}
          onAtivar={() => setAtivo(item.idLocal)}
          antes={
            <EscolhaProduto
              item={item}
              produto={produto}
              podeLimpar={!orc.servidor?.itens.some((s) => s.id === item.idServidor && s.produto)}
              somenteLeitura={leitura}
              onAlterar={(parcial) =>
                mudarItem((x) => {
                  const novo = { ...x, ...parcial };
                  // Na esquadria, outro produto pede outra tipologia.
                  if (x.tipo !== "ESQUADRIA" || !x.esquadria) return novo;
                  return { ...novo, modeloPeca: undefined, folhas: null, esquadria: { ...x.esquadria, tipologiaId: null } };
                })
              }
            />
          }
          maquete={
            ativoAqui ? (
              <MaqueteItem item={item} vidro={materiais.find((m) => m.id === item.materialId)?.nome ?? dtoItem?.vidroNome ?? ""} parametros={parametros} />
            ) : undefined
          }
          onRemover={() => alterar((o) => removerItemLocal(o, item.idLocal))}
          onTipo={(tipo: TipoItem) =>
            mudarItem((x) =>
              trocarTipoItem(x, tipo, tipo === "ESQUADRIA" && parametros ? escolhasPadrao(undefined, filtrarPorProduto(parametros, x.produto, null)) : undefined),
            )
          }
          topo={
            item.tipo === "ESQUADRIA" ? (
              <ItemEsquadria
                produto={produto}
                folhas={item.folhas}
                onFolhas={(folhas) =>
                  mudarItem((x) => ({ ...x, folhas, esquadria: { linhaId: null, corId: null, ...x.esquadria, tipologiaId: null } }))
                }
                esquadria={item.esquadria}
                parametros={parametros}
                avisos={resumo.itens[i].avisos}
                somenteLeitura={leitura}
                onAlterar={(parcial: Partial<EsquadriaLocal>) =>
                  alterar((o) => ({
                    ...o,
                    itens: o.itens.map((x) =>
                      x.idLocal === item.idLocal ? { ...x, esquadria: { tipologiaId: null, linhaId: null, corId: null, ...x.esquadria, ...parcial } } : x,
                    ),
                  }))
                }
              />
            ) : (
              <EscolhaModelo item={item} somenteLeitura={leitura} onAlterar={(parcial) => mudarItem((x) => ({ ...x, ...parcial }))} />
            )
          }
          avisoVao={resumo.itens[i].avisos.vao}
          rodape={exibicao ? <RodapeEsquadria exibicao={exibicao} /> : undefined}
        />
        );
      })}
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
