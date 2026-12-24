"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { historicoMovimentos, MSG_ESTOQUE, type ItemEstoque, type Movimento } from "@/lib/estoque/api";
import { formatarData } from "@/lib/estoque/datas";
import { formatarQuantidade } from "@/lib/estoque/quantidade";

const TAMANHO = 50;

/** Histórico de movimentos de um item, do mais recente para o mais antigo (HU-25, FR-010). */
export default function HistoricoMovimentos({ item, onFechar }: { item: ItemEstoque; onFechar: () => void }) {
  const [movs, setMovs] = useState<Movimento[] | null>(null);
  const [pagina, setPagina] = useState(1);
  const [temMais, setTemMais] = useState(false);
  const [falha, setFalha] = useState("");
  const [carregando, setCarregando] = useState(false);
  const ocupado = useRef(false);

  const carregar = useCallback(
    async (p: number) => {
      if (ocupado.current) return;
      ocupado.current = true;
      setCarregando(true);
      const r = await historicoMovimentos(item.id, p, TAMANHO);
      if (r.ok) {
        const novos = r.dados ?? [];
        setMovs((a) => (p === 1 ? novos : [...(a ?? []), ...novos]));
        setPagina(p);
        setTemMais(novos.length === TAMANHO);
        setFalha("");
      } else if (r.tipo === "sessao") {
        expirarSessao(MSG.sessao);
      } else {
        setFalha(r.mensagem || MSG_ESTOQUE.carregarHistorico);
      }
      setCarregando(false);
      ocupado.current = false;
    },
    [item.id],
  );

  useEffect(() => {
    // Carga inicial do histórico do item aberto.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void carregar(1);
  }, [carregar]);

  return (
    <section className="card detalhe" aria-label="Histórico do item">
      <div className="detalhe-topo">
        <h3>Histórico</h3>
        <button type="button" className="lnk" onClick={onFechar}>
          Fechar
        </button>
      </div>
      <p className="detalhe-nome">{item.nome}</p>
      {falha && (
        <div className="erro" role="alert">
          {falha}{" "}
          <button type="button" className="lnk" onClick={() => void carregar(movs ? pagina + 1 : 1)}>
            Tentar de novo
          </button>
        </div>
      )}
      {carregando && !movs && (
        <p className="sub" role="status">
          Carregando histórico…
        </p>
      )}
      {movs && movs.length === 0 && <p className="vazio">{MSG_ESTOQUE.nenhumMovimento}</p>}
      {movs && movs.length > 0 && (
        <ul className="usuarios">
          {movs.map((m) => (
            <li key={m.id} className="row">
              <div className="grow">
                <span className="t">
                  {`${formatarData(m.dataMovimento)} · ${m.tipo === "ENTRADA" ? "Entrada" : "Saída"}`}
                </span>
                <span className="d">{`Saldo: ${formatarQuantidade(m.saldoApos, item.unidade)}`}</span>
                {m.observacao && <span className="d">{m.observacao}</span>}
              </div>
              <span className={`v ${m.tipo === "ENTRADA" ? "bom" : "ruim"}`}>
                {`${m.tipo === "ENTRADA" ? "+" : "-"}${formatarQuantidade(m.quantidade, item.unidade)}`}
              </span>
            </li>
          ))}
        </ul>
      )}
      {temMais && (
        <button type="button" className="btn ghost block" disabled={carregando} onClick={() => void carregar(pagina + 1)}>
          Ver mais
        </button>
      )}
    </section>
  );
}
