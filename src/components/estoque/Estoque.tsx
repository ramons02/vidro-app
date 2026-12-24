"use client";
import { useCallback, useEffect, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao, notificar } from "@/lib/auth/sessao";
import { ordenarPorNome, normalizarBusca } from "@/lib/clientes/normalizarBusca";
import { listarEstoque, MSG_ESTOQUE, type ItemEstoque } from "@/lib/estoque/api";
import { formatarQuantidade } from "@/lib/estoque/quantidade";
import { useOnline } from "@/lib/useOnline";
import EstoqueLista from "./EstoqueLista";
import HistoricoMovimentos from "./HistoricoMovimentos";
import ItemEstoqueForm from "./ItemEstoqueForm";
import MovimentoForm from "./MovimentoForm";

type Painel = { tipo: "novo" } | { tipo: "detalhe" | "movimento" | "historico" | "editar"; id: number } | null;

/** Tela Estoque (HU-25): lista, movimentos, histórico, adicionar item, mínimo e inativação. Exige conexão (FR-012). */
export default function Estoque() {
  const online = useOnline();
  const [lista, setLista] = useState<ItemEstoque[] | null>(null);
  const [falha, setFalha] = useState<{ rede: boolean; texto: string } | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [busca, setBusca] = useState("");
  const [somenteBaixos, setSomenteBaixos] = useState(false);
  const [inativos, setInativos] = useState(false);
  const [painel, setPainel] = useState<Painel>(null);

  const carregar = useCallback(async () => {
    const r = await listarEstoque();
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

  const termo = normalizarBusca(busca);
  const todos = lista ?? [];
  const totalBaixos = todos.filter((i) => i.ativo && i.baixo).length;
  const visiveis = todos
    .filter((i) => inativos || i.ativo)
    .filter((i) => !somenteBaixos || (i.ativo && i.baixo))
    .filter((i) => termo === "" || normalizarBusca(i.nome).includes(termo));
  const selecionado = painel && painel.tipo !== "novo" ? todos.find((i) => i.id === painel.id) : undefined;

  function atualizado(i: ItemEstoque, mensagem: string) {
    setLista((a) => (a ? ordenarPorNome(a.map((x) => (x.id === i.id ? i : x))) : a));
    notificar(mensagem);
    setPainel(null);
    void carregar();
  }

  return (
    <section aria-label="Estoque">
      <h2>Estoque</h2>
      <p className="sub">Entradas, saídas e itens abaixo do mínimo</p>
      {!online && (
        <div className="aviso" role="status">
          {MSG_ESTOQUE.semConexao}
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
          {carregando && !falha && online && (
            <p className="sub" role="status">
              Carregando estoque…
            </p>
          )}
          {lista && (
            <EstoqueLista
              itens={visiveis}
              totalBaixos={totalBaixos}
              busca={busca}
              onBusca={setBusca}
              somenteBaixos={somenteBaixos}
              onSomenteBaixos={setSomenteBaixos}
              mostrarInativos={inativos}
              onMostrarInativos={setInativos}
              onAbrir={(id) => setPainel({ tipo: "detalhe", id })}
            />
          )}
        </div>

        <div className="col2">
          {painel?.tipo === "novo" && (
            <ItemEstoqueForm
              ocupados={todos.map((i) => i.materialId)}
              onCancelar={() => setPainel(null)}
              onSalvo={(i, m) => atualizado(i, m)}
              onInativadoOuReativado={() => undefined}
            />
          )}
          {painel?.tipo === "detalhe" && selecionado && (
            <section className="card detalhe" aria-label="Detalhe do item">
              <div className="detalhe-topo">
                <h3>Item de estoque</h3>
                <button type="button" className="lnk" onClick={() => setPainel(null)}>
                  Fechar
                </button>
              </div>
              <p className="detalhe-nome">
                {selecionado.nome}
                {!selecionado.ativo && <span className="pill p-bad"> Inativo</span>}
              </p>
              <dl className="dados">
                <dt>Em estoque</dt>
                <dd>{formatarQuantidade(selecionado.quantidade, selecionado.unidade)}</dd>
                <dt>Mínimo</dt>
                <dd>{formatarQuantidade(selecionado.quantidadeMinima, selecionado.unidade)}</dd>
                {selecionado.fornecedorNome && (
                  <>
                    <dt>Fornecedor</dt>
                    <dd>{selecionado.fornecedorNome}</dd>
                  </>
                )}
              </dl>
              <div className="acoes-linha">
                {selecionado.ativo && (
                  <button type="button" className="btn" onClick={() => setPainel({ tipo: "movimento", id: selecionado.id })}>
                    Registrar movimento
                  </button>
                )}
                <button type="button" className="btn ghost" onClick={() => setPainel({ tipo: "historico", id: selecionado.id })}>
                  Histórico
                </button>
                <button type="button" className="btn ghost" onClick={() => setPainel({ tipo: "editar", id: selecionado.id })}>
                  Mínimo e situação
                </button>
              </div>
            </section>
          )}
          {painel?.tipo === "movimento" && selecionado && (
            <MovimentoForm
              key={selecionado.id}
              item={selecionado}
              onCancelar={() => setPainel({ tipo: "detalhe", id: selecionado.id })}
              onRegistrado={(i, m) => atualizado(i, m)}
            />
          )}
          {painel?.tipo === "historico" && selecionado && (
            <HistoricoMovimentos
              key={selecionado.id}
              item={selecionado}
              onFechar={() => setPainel({ tipo: "detalhe", id: selecionado.id })}
            />
          )}
          {painel?.tipo === "editar" && selecionado && (
            <ItemEstoqueForm
              key={`${selecionado.id}-${selecionado.ativo}`}
              item={selecionado}
              ocupados={[]}
              onCancelar={() => setPainel({ tipo: "detalhe", id: selecionado.id })}
              onSalvo={(i, m) => atualizado(i, m)}
              onInativadoOuReativado={(m) => {
                notificar(m);
                setPainel(null);
                void carregar();
              }}
            />
          )}
          {!painel && (
            <button type="button" className="btn block" disabled={!online} onClick={() => setPainel({ tipo: "novo" })}>
              Adicionar item
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
