"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao, notificar } from "@/lib/auth/sessao";
import { ordenarPorNome } from "@/lib/clientes/normalizarBusca";
import {
  buscarFornecedor,
  listarFornecedores,
  MSG_FORNECEDORES,
  reativarFornecedor,
  ROTULO_CATEGORIA_FORNECEDOR,
  type Fornecedor,
} from "@/lib/fornecedores/api";
import { formatarContato, linkWhatsappFornecedor } from "@/lib/fornecedores/formatar";
import AvisoCorrecao from "../AvisoCorrecao";
import { textoDaFalha } from "@/lib/recurso";
import { useOnline } from "@/lib/useOnline";
import FornecedorForm from "./FornecedorForm";
import FornecedorLista from "./FornecedorLista";
import FornecedorRemocao from "./FornecedorRemocao";

type Painel = { tipo: "novo" } | { tipo: "detalhe" | "editar" | "remover"; id: number } | null;

function Detalhe({
  fornecedor: daLista,
  remover,
  onEditar,
  onFechar,
  onRemover,
  onCancelarRemocao,
  onMudou,
  onRemovido,
}: {
  fornecedor: Fornecedor;
  remover: boolean;
  onEditar: () => void;
  onFechar: () => void;
  onRemover: () => void;
  onCancelarRemocao: () => void;
  onMudou: (mensagem: string) => void;
  onRemovido: (mensagem: string) => void;
}) {
  // A lista traz só contato mascarado; o telefone completo vem do detalhe e fica só nesta tela (HU-32, FR-007).
  const [completo, setCompleto] = useState<Fornecedor | null>(null);
  useEffect(() => {
    if (!navigator.onLine) return;
    let vivo = true;
    void buscarFornecedor(daLista.id).then((r) => {
      if (vivo && r.ok && r.dados) setCompleto(r.dados);
    });
    return () => {
      vivo = false;
    };
  }, [daLista.id]);
  const fornecedor = completo ? { ...daLista, ...completo } : daLista;
  const wa = linkWhatsappFornecedor(fornecedor.whatsapp);
  const itens = fornecedor.categorias.map((c) => ROTULO_CATEGORIA_FORNECEDOR[c]).join(", ");
  return (
    <section className="card detalhe" aria-label="Detalhe do fornecedor">
      <div className="detalhe-topo">
        <h3>Fornecedor</h3>
        <button type="button" className="lnk" onClick={onFechar}>
          Fechar
        </button>
      </div>
      <p className="detalhe-nome">
        {fornecedor.nome}
        {!fornecedor.ativo && <span className="pill p-bad"> Inativo</span>}
      </p>
      <dl className="dados">
        <dt>Fornece</dt>
        <dd>{itens}</dd>
        {fornecedor.descricao && (
          <>
            <dt>Descrição</dt>
            <dd>{fornecedor.descricao}</dd>
          </>
        )}
        <dt>Prazo médio</dt>
        <dd>{`${fornecedor.prazoMedioDias} ${fornecedor.prazoMedioDias === 1 ? "dia" : "dias"}`}</dd>
        {(fornecedor.telefone || fornecedor.telefoneMascarado) && (
          <>
            <dt>Telefone</dt>
            <dd>{fornecedor.telefone ? formatarContato(fornecedor.telefone) : fornecedor.telefoneMascarado}</dd>
          </>
        )}
        {(fornecedor.whatsapp || fornecedor.whatsappMascarado) && (
          <>
            <dt>WhatsApp</dt>
            <dd>
              {fornecedor.whatsapp ? formatarContato(fornecedor.whatsapp) : fornecedor.whatsappMascarado}
              {wa && (
                <>
                  {" "}
                  <a className="lnk" href={wa} target="_blank" rel="noopener noreferrer" aria-label={`Chamar ${fornecedor.nome} no WhatsApp`}>
                    Abrir
                  </a>
                </>
              )}
            </dd>
          </>
        )}
      </dl>
      {remover ? (
        <FornecedorRemocao
          fornecedor={fornecedor}
          onCancelar={onCancelarRemocao}
          onInativado={onMudou}
          onRemovido={onRemovido}
        />
      ) : (
        <div className="acoes-linha">
          <button type="button" className="btn" onClick={onEditar}>
            Editar
          </button>
          <button type="button" className="btn ghost perigo-borda" onClick={onRemover}>
            Remover
          </button>
        </div>
      )}
    </section>
  );
}

/** Seção Fornecedores da tela Materiais (HU-21): lista, cadastro, edição, remoção e inativação. */
export default function Fornecedores() {
  const online = useOnline();
  const [lista, setLista] = useState<Fornecedor[] | null>(null);
  const [falha, setFalha] = useState<{ rede: boolean; texto: string } | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [inativos, setInativos] = useState(false);
  const [painel, setPainel] = useState<Painel>(null);
  const [correcao, setCorrecao] = useState(0);
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const emAcao = useRef(false);

  const carregar = useCallback(async () => {
    const r = await listarFornecedores();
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

  async function reativar(f: Fornecedor) {
    if (emAcao.current) return;
    setAviso("");
    if (!navigator.onLine) return setAviso(MSG_FORNECEDORES.semConexao);
    emAcao.current = true;
    setOcupado(true);
    const r = await reativarFornecedor(f.id);
    if (r.ok) {
      notificar(r.mensagem || "Fornecedor reativado.");
      void carregar();
    } else if (r.tipo === "sessao") {
      expirarSessao(MSG.sessao);
    } else {
      setAviso(textoDaFalha(r));
    }
    emAcao.current = false;
    setOcupado(false);
  }

  const visiveis = (lista ?? []).filter((f) => inativos || f.ativo);
  const selecionado = painel && painel.tipo !== "novo" ? (lista ?? []).find((f) => f.id === painel.id) : undefined;

  return (
    <section aria-label="Fornecedores">
      {!online && (
        <div className="aviso" role="status">
          {lista ? MSG_FORNECEDORES.semConexao : MSG_FORNECEDORES.semConexaoLista}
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
            <input type="checkbox" checked={inativos} onChange={(e) => setInativos(e.target.checked)} />
            Mostrar inativos
          </label>
          {carregando && !falha && online && (
            <p className="sub" role="status">
              Carregando fornecedores…
            </p>
          )}
          {lista && (
            <div className="card">
              {visiveis.length === 0 ? (
                <p className="vazio">{MSG_FORNECEDORES.nenhum}</p>
              ) : (
                <FornecedorLista
                  fornecedores={visiveis}
                  ocupado={ocupado}
                  onAbrir={(id) => {
                    setCorrecao(0);
                    setPainel({ tipo: "detalhe", id });
                  }}
                  onReativar={(f) => void reativar(f)}
                />
              )}
            </div>
          )}
        </div>

        <div className="col2">
          {painel?.tipo === "novo" && (
            <FornecedorForm
              onCancelar={() => setPainel(null)}
              onSalvo={(_f, msg) => {
                notificar(msg || "Fornecedor cadastrado.");
                setPainel(null);
                void carregar();
              }}
            />
          )}
          {painel?.tipo === "editar" && selecionado && (
            <FornecedorForm
              key={selecionado.id}
              fornecedor={selecionado}
              onCancelar={() => setPainel({ tipo: "detalhe", id: selecionado.id })}
              onSalvo={(f, msg) => {
                notificar(msg || "Fornecedor atualizado.");
                setCorrecao(f.documentosJaEmitidos ?? 0);
                setPainel({ tipo: "detalhe", id: f.id });
                void carregar();
              }}
            />
          )}
          {painel?.tipo === "detalhe" && correcao > 0 && <AvisoCorrecao quantidade={correcao} />}
          {(painel?.tipo === "detalhe" || painel?.tipo === "remover") && selecionado && (
            <Detalhe
              key={`${selecionado.id}-${selecionado.ativo}`}
              fornecedor={selecionado}
              remover={painel.tipo === "remover"}
              onEditar={() => setPainel({ tipo: "editar", id: selecionado.id })}
              onFechar={() => setPainel(null)}
              onRemover={() => setPainel({ tipo: "remover", id: selecionado.id })}
              onCancelarRemocao={() => setPainel({ tipo: "detalhe", id: selecionado.id })}
              onMudou={(m) => {
                notificar(m);
                setPainel({ tipo: "detalhe", id: selecionado.id });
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
              Novo fornecedor
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
