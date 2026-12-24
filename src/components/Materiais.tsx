"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao, notificar } from "@/lib/auth/sessao";
import { normalizarBusca, ordenarPorNome } from "@/lib/clientes/normalizarBusca";
import { formatarPreco } from "@/lib/dinheiro";
import {
  CATEGORIAS,
  inativarMaterial,
  listarMateriais,
  MSG_MATERIAIS,
  reativarMaterial,
  removerMaterial,
  ROTULO_UNIDADE,
  type Categoria,
  type Material,
  type Resultado,
} from "@/lib/materiais/api";
import { textoDaFalha } from "@/lib/recurso";
import { useOnline } from "@/lib/useOnline";
import Fornecedores from "./fornecedores/Fornecedores";
import ExigeConexao from "./offline/ExigeConexao";
import MaterialForm from "./MaterialForm";

type Painel = { tipo: "novo" } | { tipo: "detalhe" | "editar"; id: number } | null;

const ROTULO_CATEGORIA = Object.fromEntries(CATEGORIAS.map((c) => [c.valor, c.rotulo])) as Record<
  Categoria,
  string
>;

function Detalhe({
  material,
  onEditar,
  onFechar,
  onMudou,
  onRemovido,
}: {
  material: Material;
  onEditar: () => void;
  onFechar: () => void;
  onMudou: (mensagem: string) => void;
  onRemovido: (mensagem: string) => void;
}) {
  const online = useOnline();
  const [aviso, setAviso] = useState("");
  const [oferecerInativar, setOferecerInativar] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const emAcao = useRef(false);

  async function agir<T>(pedido: () => Promise<Resultado<T>>, aoSucesso: (m: string) => void) {
    if (emAcao.current) return;
    setAviso("");
    if (!navigator.onLine) return setAviso(MSG_MATERIAIS.semConexao);
    emAcao.current = true;
    setOcupado(true);
    const r = await pedido();
    if (r.ok) {
      aoSucesso(r.mensagem);
    } else if (r.tipo === "sessao") {
      expirarSessao(MSG.sessao);
    } else {
      setAviso(textoDaFalha(r));
      const dados = r.dados as { podeInativar?: boolean } | undefined;
      setOferecerInativar(r.tipo === "conflito" && dados?.podeInativar === true);
      setConfirmando(false);
    }
    emAcao.current = false;
    setOcupado(false);
  }

  const alternar = () =>
    agir(
      () => (material.ativo ? inativarMaterial(material.id) : reativarMaterial(material.id)),
      (m) => onMudou(m || (material.ativo ? "Material inativado." : "Material reativado.")),
    );

  return (
    <section className="card detalhe" aria-label="Detalhe do material">
      <div className="detalhe-topo">
        <h3>Material</h3>
        <button type="button" className="lnk" onClick={onFechar}>
          Fechar
        </button>
      </div>
      <p className="detalhe-nome">
        {material.nome}
        {!material.ativo && <span className="pill p-bad"> Inativo</span>}
      </p>
      <dl className="dados">
        <dt>Categoria</dt>
        <dd>{ROTULO_CATEGORIA[material.categoria]}</dd>
        <dt>Unidade</dt>
        <dd>{ROTULO_UNIDADE[material.unidade]}</dd>
        <dt>Preço</dt>
        <dd>{formatarPreco(material.preco)}</dd>
        <dt>Fornecedor</dt>
        <dd>
          {material.fornecedorNome
            ? material.fornecedorAtivo === false
              ? `${material.fornecedorNome} (inativo)`
              : material.fornecedorNome
            : "Sem fornecedor"}
        </dd>
      </dl>
      {!online && !aviso && (
        <div className="aviso" role="status">
          {MSG_MATERIAIS.semConexao}
        </div>
      )}
      {aviso && (
        <div className="erro" role="alert">
          {aviso}
          {oferecerInativar && material.ativo && (
            <>
              {" "}
              <button type="button" className="lnk" disabled={ocupado} onClick={() => void alternar()}>
                Inativar
              </button>
            </>
          )}
        </div>
      )}
      {confirmando ? (
        <div className="confirma" role="alertdialog" aria-label="Confirmar remoção">
          <p>Remover este material apaga o cadastro de forma definitiva. Deseja remover?</p>
          <div className="form-acoes">
            <button type="button" className="btn ghost" onClick={() => setConfirmando(false)}>
              Cancelar
            </button>
            <button
              type="button"
              className="btn perigo"
              disabled={ocupado}
              onClick={() =>
                void agir(
                  () => removerMaterial(material.id),
                  (m) => onRemovido(m || "Material removido."),
                )
              }
            >
              Remover
            </button>
          </div>
        </div>
      ) : (
        <div className="acoes-linha">
          <button type="button" className="btn" disabled={ocupado} onClick={onEditar}>
            Editar
          </button>
          <button type="button" className="btn ghost" disabled={ocupado} onClick={() => void alternar()}>
            {material.ativo ? "Inativar" : "Reativar"}
          </button>
          <button
            type="button"
            className="btn ghost perigo-borda"
            disabled={ocupado}
            onClick={() => {
              setAviso("");
              setOferecerInativar(false);
              setConfirmando(true);
            }}
          >
            Remover
          </button>
        </div>
      )}
    </section>
  );
}

/** Tela Materiais: duas seções, Materiais e Fornecedores (HU-21). */
export default function Materiais() {
  const [secao, setSecao] = useState<"materiais" | "fornecedores">("materiais");
  return (
    <>
      <h2>Materiais</h2>
      <p className="sub">{secao === "materiais" ? "Preços usados nos orçamentos" : "Quem fornece e em quanto tempo"}</p>
      <div className="abas" role="tablist" aria-label="Seções de materiais">
        <button
          type="button"
          role="tab"
          aria-selected={secao === "materiais"}
          className={secao === "materiais" ? "on" : ""}
          onClick={() => setSecao("materiais")}
        >
          Materiais
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={secao === "fornecedores"}
          className={secao === "fornecedores" ? "on" : ""}
          onClick={() => setSecao("fornecedores")}
        >
          Fornecedores
        </button>
      </div>
      {secao === "materiais" ? <SecaoMateriais /> : <ExigeConexao><Fornecedores /></ExigeConexao>}
    </>
  );
}

/** Seção Materiais: lista com busca e filtro, cadastro, edição de preço, inativar e remover. */
function SecaoMateriais() {
  const online = useOnline();
  const [lista, setLista] = useState<Material[] | null>(null);
  const [falha, setFalha] = useState<{ rede: boolean; texto: string } | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [busca, setBusca] = useState("");
  const [categoria, setCategoria] = useState<Categoria | "">("");
  const [inativos, setInativos] = useState(false);
  const [painel, setPainel] = useState<Painel>(null);

  const carregar = useCallback(async () => {
    const r = await listarMateriais();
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

  const termo = normalizarBusca(busca);
  const visiveis = (lista ?? []).filter(
    (m) =>
      (inativos || m.ativo) &&
      (categoria === "" || m.categoria === categoria) &&
      (termo === "" || normalizarBusca(m.nome).includes(termo)),
  );
  const selecionado =
    painel && painel.tipo !== "novo" ? (lista ?? []).find((m) => m.id === painel.id) : undefined;

  return (
    <>
      {!online && (
        <div className="aviso" role="status">
          {lista ? MSG_MATERIAIS.semConexao : MSG_MATERIAIS.semConexaoLista}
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
          <label htmlFor="busca-material" className="sr-only">
            Buscar material
          </label>
          <input
            id="busca-material"
            className="f busca"
            type="search"
            placeholder="Buscar material"
            autoComplete="off"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
          <label htmlFor="filtro-categoria" className="sr-only">
            Filtrar por categoria
          </label>
          <select
            id="filtro-categoria"
            className="f busca"
            value={categoria}
            onChange={(e) => setCategoria(e.target.value as Categoria | "")}
          >
            <option value="">Todas as categorias</option>
            {CATEGORIAS.map((c) => (
              <option key={c.valor} value={c.valor}>
                {c.rotulo}
              </option>
            ))}
          </select>
          <label className="chk interruptor">
            <input type="checkbox" checked={inativos} onChange={(e) => setInativos(e.target.checked)} />
            Mostrar inativos
          </label>

          {carregando && !falha && online && (
            <p className="sub" role="status">
              Carregando materiais…
            </p>
          )}
          {lista && (
            <div className="card">
              {visiveis.length === 0 ? (
                <p className="vazio">{MSG_MATERIAIS.nenhum}</p>
              ) : (
                <ul className="usuarios">
                  {visiveis.map((m) => (
                    <li key={m.id} className={`row${m.ativo ? "" : " inativo"}`}>
                      <button
                        type="button"
                        className="grow abrir"
                        aria-label={`Abrir ${m.nome}`}
                        onClick={() => setPainel({ tipo: "detalhe", id: m.id })}
                      >
                        <span className="t">{m.nome}</span>
                        <span className="d">
                          {ROTULO_CATEGORIA[m.categoria]} · Unidade: {ROTULO_UNIDADE[m.unidade]}
                        </span>
                        {!m.ativo && <span className="pill p-bad">Inativo</span>}
                      </button>
                      <div className="v">{formatarPreco(m.preco)}</div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <div className="col2">
          {painel?.tipo === "novo" && (
            <MaterialForm
              onCancelar={() => setPainel(null)}
              onSalvo={(_m, msg) => {
                notificar(msg || "Material cadastrado.");
                setPainel(null);
                void carregar();
              }}
            />
          )}
          {painel?.tipo === "editar" && selecionado && (
            <MaterialForm
              key={selecionado.id}
              material={selecionado}
              onCancelar={() => setPainel({ tipo: "detalhe", id: selecionado.id })}
              onSalvo={(m, msg) => {
                notificar(msg || "Material atualizado.");
                setPainel({ tipo: "detalhe", id: m.id });
                void carregar();
              }}
            />
          )}
          {painel?.tipo === "detalhe" && selecionado && (
            <Detalhe
              key={`${selecionado.id}-${selecionado.ativo}`}
              material={selecionado}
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
              + Novo material
            </button>
          )}
        </div>
      </div>
    </>
  );
}
