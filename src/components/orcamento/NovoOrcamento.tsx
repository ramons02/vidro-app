"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { paraCampo } from "@/lib/decimal";
import { lerMedidaCalc, lerQuantidadeCalc } from "@/lib/calculadora/entrada";
import { carregarCatalogo, type Catalogo } from "@/lib/orcamentos/catalogo";
import { lerPercentual, lerValidade, MSG_ORC } from "@/lib/orcamentos/entrada";
import { carregarParametros, escolhasPadrao, type Parametros } from "@/lib/orcamentos/parametros";
import { gravarRascunho, novoRascunho } from "@/lib/orcamentos/local";
import { solicitarEfetivo, tipoDocumentoDe } from "@/lib/orcamentos/notaFiscal";
import { espacoEsgotado, MSG_SEM_ESPACO } from "@/lib/offline/db";
import { useOnline } from "@/lib/useOnline";
import CamposOrcamento, { type DadosCampos, type ErrosCampos } from "./CamposOrcamento";
import EditorOrcamento from "./EditorOrcamento";
import { escolhaDaTipologiaDeVidro, produtoDaTipologia } from "@/lib/orcamentos/produtos";
import { carregarBiblioteca } from "@/lib/tipologias/cache";
import type { Tipologia } from "@/lib/tipologias/tipos";

/** Padrões da API (parâmetros de configuração): instalação 15% e validade 15 dias. */
const PADRAO = { percentualInstalacao: "15", validadeDias: "15" };

/** Medida vinda do endereço da calculadora ("120.0" vira "120,0"); valor inválido vira campo vazio. */
function medidaDoEndereco(texto: string | null, campo: "largura" | "altura"): string {
  if (texto === null) return "";
  const r = lerMedidaCalc(texto, campo);
  return r.ok ? paraCampo(r.valor) : "";
}

function validar(d: DadosCampos): ErrosCampos {
  const e: ErrosCampos = {};
  if (d.clienteId === null) e.clienteId = MSG_ORC.cliente;
  if (d.descricao.trim() === "") e.descricao = MSG_ORC.descricao;
  const p = lerPercentual(d.percentualInstalacao);
  if (!p.ok) e.percentualInstalacao = p.mensagem;
  const v = lerValidade(d.validadeDias);
  if (!v.ok) e.validadeDias = v.mensagem;
  return e;
}

/**
 * Novo orçamento (HU-11): cliente ativo, descrição da obra, instalação e validade. O orçamento nasce Rascunho,
 * já com o primeiro item, guardado no aparelho e sincronizado quando houver conexão. Lê os parâmetros
 * `largura`, `altura`, `quantidade` e `material` enviados pela calculadora (HU-10).
 */
export default function NovoOrcamento() {
  const online = useOnline();
  const busca = useSearchParams();
  const [catalogo, setCatalogo] = useState<Catalogo | null>(null);
  const [dados, setDados] = useState<DadosCampos>({ clienteId: null, descricao: "", desconto: "", formaPagamento: null, solicitarNf: false, ...PADRAO });
  const [erros, setErros] = useState<ErrosCampos>({});
  const [enviado, setEnviado] = useState(false);
  const [parametros, setParametros] = useState<Parametros | null>(null);
  const [biblioteca, setBiblioteca] = useState<Tipologia[]>([]);
  const [criado, setCriado] = useState<string | null>(null);
  const [semEspaco, setSemEspaco] = useState(false);
  const criando = useRef(false);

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

  // Veio da biblioteca (HU-08): confere a tipologia para abrir o primeiro item como esquadria ou vidro.
  const tipologiaPedida = busca.get("tipologia");
  useEffect(() => {
    if (tipologiaPedida === null) return;
    let vivo = true;
    void carregarBiblioteca().then((r) => {
      if (vivo && (r.estado === "ok" || r.estado === "falha")) setBiblioteca(r.dados?.tipologias ?? []);
    });
    void carregarParametros().then((r) => {
      if (vivo && r.estado === "ok") setParametros(r.parametros);
    });
    return () => {
      vivo = false;
    };
  }, [tipologiaPedida]);

  const clientes = catalogo?.clientes.filter((c) => c.ativo) ?? [];

  function alterar(p: Partial<DadosCampos>) {
    const novo = { ...dados, ...p };
    setDados(novo);
    if (enviado) setErros(validar(novo));
  }

  function criar() {
    if (criando.current) return;
    const e = validar(dados);
    setEnviado(true);
    setErros(e);
    if (Object.keys(e).length > 0) return;
    // Sem espaço no aparelho: não cria rascunho novo e não apaga o que existe (HU-22).
    if (espacoEsgotado()) return setSemEspaco(true);
    criando.current = true;
    const pendenteEscolhido = catalogo?.clientes.find((c) => c.id === dados.clienteId && c.pendente);
    const pedido = busca.get("material");
    const daCalculadora = pedido !== null ? catalogo?.vidros.find((v) => v.id === Number(pedido)) : undefined;
    const material = daCalculadora ?? catalogo?.vidros[0] ?? null;
    const q = busca.get("quantidade");
    const quantidade = q !== null && lerQuantidadeCalc(q).ok ? q.trim() : "1";
    const idTipologia = tipologiaPedida !== null && /^\d+$/.test(tipologiaPedida) ? Number(tipologiaPedida) : null;
    const aluminio = idTipologia !== null ? parametros?.tipologias.find((t) => t.id === idTipologia) : undefined;
    const deVidro = aluminio ? undefined : biblioteca.find((t) => t.id === idTipologia && t.categoria !== "ALUMINIO");
    const rascunho = novoRascunho({
      clienteId: dados.clienteId,
      ...(pendenteEscolhido?.idLocal ? { clienteIdLocal: pendenteEscolhido.idLocal } : {}),
      clienteNome: catalogo?.clientes.find((c) => c.id === dados.clienteId)?.nome ?? "",
      descricao: dados.descricao.trim(),
      percentualInstalacao: dados.percentualInstalacao,
      validadeDias: dados.validadeDias,
      solicitarNf: solicitarEfetivo(dados.solicitarNf, tipoDocumentoDe(dados.clienteId, clientes)),
      item: {
        materialId: material?.id ?? null,
        larguraCm: medidaDoEndereco(busca.get("largura"), "largura"),
        alturaCm: medidaDoEndereco(busca.get("altura"), "altura"),
        quantidade,
        ...(aluminio && parametros
          ? {
              tipo: "ESQUADRIA" as const,
              esquadria: escolhasPadrao({ tipologiaId: idTipologia, linhaId: null, corId: null }, parametros),
              produto: produtoDaTipologia(aluminio.modelo),
            }
          : {}),
        ...(deVidro ? escolhaDaTipologiaDeVidro(deVidro) : {}),
      },
    });
    gravarRascunho(rascunho);
    // Abre o orçamento aqui mesmo, sem nova ida ao servidor, para funcionar sem conexão; o endereço passa a ser o do orçamento.
    window.history.replaceState(null, "", `/sistema/orcamentos/${rascunho.idLocal}`);
    setCriado(rascunho.idLocal);
  }

  if (criado) return <EditorOrcamento referencia={criado} />;

  return (
    <>
      <h2>Novo orçamento</h2>
      <p className="sub">Escolha o cliente e descreva a obra</p>
      {catalogo?.semClientes && (
        <div className="aviso" role="status">
          {MSG_ORC.semClientes}
        </div>
      )}
      {catalogo?.falhaClientes && (
        <div className="erro" role="alert">
          {MSG_ORC.falhaClientes}
        </div>
      )}
      {catalogo && !catalogo.semClientes && !catalogo.falhaClientes && clientes.length === 0 && (
        <div className="aviso" role="status">
          Nenhum cliente ativo. Cadastre em{" "}
          <Link href="/sistema/clientes" className="lnk">
            Clientes
          </Link>
          .
        </div>
      )}
      {semEspaco && (
        <div className="erro" role="alert">
          {MSG_SEM_ESPACO}
        </div>
      )}
      <form
        onSubmit={(ev) => {
          ev.preventDefault();
          criar();
        }}
        noValidate
        aria-label="Novo orçamento"
      >
        <CamposOrcamento
          dados={dados}
          semFinanceiro
          erros={erros}
          clientes={clientes}
          clienteNome=""
          clienteInativo={false}
          desabilitado={false}
          onAlterar={alterar}
          onSair={() => {
            if (enviado) setErros(validar(dados));
          }}
        />
        <button type="submit" className="btn block">
          Criar orçamento
        </button>
      </form>
    </>
  );
}
