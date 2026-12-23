"use client";
import { useEffect, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { buscarObra, excluirLancamento } from "@/lib/financeiro/api";
import { dataBr, ehNegativo, hojeSaoPaulo, moeda } from "@/lib/financeiro/formato";
import { MSG_FIN, type Lancamento, type Obra, type ObraDetalhe } from "@/lib/financeiro/tipos";
import { textoDaFalha } from "@/lib/recurso";
import LancamentoForm from "./LancamentoForm";
import { GerarParcelas, ReceberParcela } from "./ParcelasForm";

type Modo =
  | { tipo: "lista" }
  | { tipo: "novo" }
  | { tipo: "editar"; l: Lancamento }
  | { tipo: "receber"; l: Lancamento }
  | { tipo: "excluir"; l: Lancamento };

type Carga = { estado: "carregando" } | { estado: "erro"; mensagem: string } | { estado: "ok"; detalhe: ObraDetalhe };

/** Lançamentos de uma obra: totais, parcelas, editar, excluir com confirmação, receber e gerar parcelas (CA-5, CA-6). */
export default function ObraLancamentos({
  orcamentoId,
  obras,
  versao,
  onMudou,
  onFechar,
}: {
  orcamentoId: number;
  obras: Obra[];
  versao: number;
  onMudou: (mensagem: string, avisos?: string[]) => void;
  onFechar: () => void;
}) {
  const [carga, setCarga] = useState<Carga>({ estado: "carregando" });
  const [modo, setModo] = useState<Modo>({ tipo: "lista" });
  const [erro, setErro] = useState("");
  const [excluindo, setExcluindo] = useState(false);
  const trava = useRef(false);

  useEffect(() => {
    let vivo = true;
    (async () => {
      if (!navigator.onLine) return vivo && setCarga({ estado: "erro", mensagem: MSG_FIN.semConexaoVer });
      const r = await buscarObra(orcamentoId);
      if (!vivo) return;
      if (r.ok) return setCarga({ estado: "ok", detalhe: r.dados });
      if (r.tipo === "sessao") return expirarSessao(MSG.sessao);
      setCarga({ estado: "erro", mensagem: textoDaFalha(r) });
    })();
    return () => {
      vivo = false;
    };
  }, [orcamentoId, versao]);

  const fechar = (
    <button type="button" className="lnk" onClick={onFechar}>
      Fechar
    </button>
  );

  if (carga.estado === "carregando") return <p className="splash">Carregando...</p>;
  if (carga.estado === "erro") {
    return (
      <section className="card">
        <div className="aviso" role="alert">
          {carga.mensagem}
        </div>
        {fechar}
      </section>
    );
  }

  const { obra, totais, lancamentos } = carga.detalhe;
  const temReceita = lancamentos.some((l) => l.tipo === "RECEITA");
  const hoje = hojeSaoPaulo();

  function voltar(mensagem: string, avisos?: string[]) {
    setModo({ tipo: "lista" });
    setErro("");
    onMudou(mensagem, avisos);
  }

  async function confirmarExclusao(l: Lancamento) {
    if (trava.current) return;
    setErro("");
    if (!navigator.onLine) return setErro(MSG_FIN.semConexaoExcluir);
    trava.current = true;
    setExcluindo(true);
    const r = await excluirLancamento(l.id);
    trava.current = false;
    setExcluindo(false);
    if (r.ok) return voltar(r.mensagem);
    if (r.tipo === "sessao") return expirarSessao(MSG.sessao);
    setErro(textoDaFalha(r));
  }

  return (
    <section className="obra-painel" aria-label={`Lançamentos da obra ${obra.numero}`}>
      <div className="card">
        <div className="detalhe-topo">
          <h3>Obra {obra.numero}</h3>
          {fechar}
        </div>
        <p className="detalhe-nome">
          {obra.cliente}: {obra.descricao}
        </p>
        <div className="pills">
          <span className={`pill ${obra.situacao === "CONCLUIDA" ? "p-ok" : "p-blue"}`}>
            {obra.situacao === "CONCLUIDA" ? "Concluída" : "Em andamento"}
          </span>
        </div>
        <dl className="dados">
          <dt>Valor da obra</dt>
          <dd>{moeda(obra.valorTotal)}</dd>
          <dt>Receita</dt>
          <dd>{moeda(totais.receita)}</dd>
          <dt>Custo</dt>
          <dd>{moeda(totais.custo)}</dd>
          <dt>Lucro</dt>
          <dd className={ehNegativo(totais.lucro) ? "neg" : undefined}>{moeda(totais.lucro)}</dd>
          <dt>Recebido</dt>
          <dd>{moeda(totais.recebido)}</dd>
          <dt>Saldo</dt>
          <dd>{moeda(totais.saldo)}</dd>
        </dl>
      </div>

      {modo.tipo === "novo" && (
        <LancamentoForm obras={obras} obraInicial={orcamentoId} onSalvo={(l, m) => voltar(m, l.avisos)} onCancelar={() => setModo({ tipo: "lista" })} />
      )}
      {modo.tipo === "editar" && (
        <LancamentoForm obras={obras} lancamento={modo.l} onSalvo={(l, m) => voltar(m, l.avisos)} onCancelar={() => setModo({ tipo: "lista" })} />
      )}
      {modo.tipo === "receber" && (
        <ReceberParcela lancamento={modo.l} onRecebida={(m) => voltar(m)} onCancelar={() => setModo({ tipo: "lista" })} />
      )}

      <div className="card">
        <h3>Lançamentos</h3>
        {lancamentos.length === 0 && <p className="vazio">Nenhum lançamento nesta obra.</p>}
        <ul className="usuarios">
          {lancamentos.map((l) => {
            const prevista = l.situacao === "PREVISTO";
            const vencida = prevista && l.vencimento !== null && l.vencimento < hoje;
            return (
              <li key={l.id} className="row lanc">
                <div className="grow">
                  <div className="t">
                    {l.tipo === "RECEITA" ? "Receita" : "Despesa"}: {moeda(l.valor)}
                  </div>
                  <div className="d">
                    {prevista ? `Vence em ${dataBr(l.vencimento)}` : dataBr(l.dataLancamento)}
                    {l.descricao ? ` · ${l.descricao}` : ""}
                  </div>
                  {prevista && (
                    <div className="pills">
                      <span className={`pill ${vencida ? "p-bad" : "p-warn"}`}>{vencida ? "Vencida" : "Prevista"}</span>
                    </div>
                  )}
                  {modo.tipo === "excluir" && modo.l.id === l.id && (
                    <div className="confirma" role="alertdialog" aria-label="Confirmar exclusão">
                      <p>Excluir este lançamento? Os totais serão recalculados.</p>
                      <div className="acoes-linha">
                        <button type="button" className="btn ghost" onClick={() => setModo({ tipo: "lista" })}>
                          Cancelar
                        </button>
                        <button type="button" className="btn perigo" disabled={excluindo} onClick={() => confirmarExclusao(l)}>
                          {excluindo ? "Excluindo…" : "Excluir"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
                <div className="acoes">
                  {prevista && (
                    <button type="button" className="lnk bom" onClick={() => setModo({ tipo: "receber", l })}>
                      Receber
                    </button>
                  )}
                  <button type="button" className="lnk" onClick={() => setModo({ tipo: "editar", l })}>
                    Editar
                  </button>
                  <button type="button" className="lnk ruim" onClick={() => { setErro(""); setModo({ tipo: "excluir", l }); }}>
                    Excluir
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
        {erro && (
          <div className="erro" role="alert">
            {erro}
          </div>
        )}
      </div>

      {modo.tipo === "lista" && (
        <div className="acoes-linha obra-acoes">
          <button type="button" className="btn" onClick={() => setModo({ tipo: "novo" })}>
            Lançar nesta obra
          </button>
        </div>
      )}
      {modo.tipo === "lista" && !temReceita && (
        <GerarParcelas orcamentoId={orcamentoId} onGeradas={(m) => voltar(m)} />
      )}
    </section>
  );
}
