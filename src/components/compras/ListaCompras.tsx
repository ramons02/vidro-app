"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { baixarExcel, buscarLista } from "@/lib/compras/api";
import { moedaCompra } from "@/lib/compras/formato";
import { MSG_COMPRAS, XLSX, type ListaCompras as Lista } from "@/lib/compras/tipos";
import { entregarArquivo } from "@/lib/entregarArquivo";
import { textoDaFalha } from "@/lib/recurso";
import { useOnline } from "@/lib/useOnline";
import GrupoFornecedor from "./GrupoFornecedor";
import SeletorOrcamento from "./SeletorOrcamento";

/**
 * Tela Lista de compras (HU-26): orçamento aprovado, materiais por fornecedor, abatimento do estoque e exportação para Excel.
 * A API calcula tudo a cada abertura; a tela só exibe. Exige conexão (FR-012).
 */
export default function ListaCompras({ orcamentoInicial = null }: { orcamentoInicial?: number | null }) {
  const online = useOnline();
  const [orcamento, setOrcamento] = useState<number | null>(orcamentoInicial);
  const [abater, setAbater] = useState(true);
  const [lista, setLista] = useState<Lista | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const requisicao = useRef(0);
  const trava = useRef(false);

  const carregar = useCallback(async (id: number, abaterEstoque: boolean) => {
    const minha = ++requisicao.current;
    setCarregando(true);
    setErro("");
    const r = await buscarLista(id, abaterEstoque);
    if (minha !== requisicao.current) return;
    setCarregando(false);
    if (r.ok) return setLista(r.dados);
    if (r.tipo === "sessao") return expirarSessao(MSG.sessao);
    setLista(null);
    setErro(textoDaFalha(r));
  }, []);

  useEffect(() => {
    if (orcamento === null || !online) return;
    // Troca de orçamento, da chave de estoque ou retorno da conexão: calcula de novo no servidor.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void carregar(orcamento, abater);
  }, [orcamento, abater, online, carregar]);

  function escolher(id: number | null) {
    requisicao.current++;
    setOrcamento(id);
    setLista(null);
    setErro("");
    setAviso("");
    setCarregando(false);
  }

  async function exportar() {
    if (orcamento === null || trava.current) return;
    setAviso("");
    if (!navigator.onLine) return setAviso(MSG_COMPRAS.semConexao);
    trava.current = true;
    setOcupado(true);
    const fim = () => {
      trava.current = false;
      setOcupado(false);
    };
    const r = await baixarExcel(orcamento, abater);
    if (!r.ok) {
      fim();
      if (r.tipo === "sessao") return expirarSessao(MSG.sessao);
      return setAviso(r.mensagem);
    }
    await entregarArquivo(r.blob, r.nome, true, XLSX);
    fim();
  }

  const avisos = lista ? [...lista.avisos] : [];
  if (lista?.abaterEstoque && !avisos.some((a) => a.toLowerCase().includes("reservado"))) avisos.push(MSG_COMPRAS.avisoReserva);

  return (
    <div>
      <h2>Lista de compras</h2>
      <p className="sub">Materiais do orçamento aprovado, por fornecedor</p>
      {!online && (
        <div className="aviso" role="status">
          {MSG_COMPRAS.semConexao}
        </div>
      )}
      <SeletorOrcamento valor={orcamento} online={online} onEscolher={escolher} />
      <label className="chk interruptor">
        <input type="checkbox" checked={abater} onChange={(e) => setAbater(e.target.checked)} />
        Abater do estoque
      </label>
      <button type="button" className="btn block compras-exportar" disabled={!online || orcamento === null || !lista || ocupado} onClick={() => void exportar()}>
        {ocupado ? "Gerando..." : "Exportar para Excel"}
      </button>
      {aviso && (
        <div className="erro" role="alert">
          {aviso}
        </div>
      )}
      {online && erro && (
        <div className="erro" role="alert">
          {erro}
        </div>
      )}
      {online && carregando && !lista && (
        <p className="sub" role="status">
          Carregando a lista...
        </p>
      )}
      {lista && (
        <>
          {avisos.length > 0 && (
            <div className="aviso" role="status" aria-label="Avisos">
              {avisos.map((a) => (
                <p key={a} className="compras-aviso">
                  {a}
                </p>
              ))}
            </div>
          )}
          {lista.grupos.map((g) => (
            <GrupoFornecedor key={g.fornecedorId ?? "sem"} grupo={g} abaterEstoque={lista.abaterEstoque} />
          ))}
          <p className="total compras-geral">{`Total geral: ${moedaCompra(lista.totalGeral)}`}</p>
        </>
      )}
    </div>
  );
}
