"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao, notificar } from "@/lib/auth/sessao";
import { excluirTipologia } from "@/lib/tipologias/api";
import { carregarBiblioteca, removerTipologiaLocal, type Biblioteca as DadosBiblioteca } from "@/lib/tipologias/cache";
import { consumirFiltroInicial } from "@/lib/tipologias/retorno";
import { filtrarTipologias, type Filtro } from "@/lib/tipologias/filtros";
import { textoDaFalha } from "@/lib/recurso";
import { MSG_TIPOLOGIAS } from "@/lib/tipologias/tipos";
import { criarUsar } from "@/lib/tipologias/usar";
import { useOnline } from "@/lib/useOnline";
import CartaoTipologia from "./CartaoTipologia";
import ConfirmarExclusao from "./ConfirmarExclusao";
import FiltrosTipologia from "./FiltrosTipologia";
import PainelLinhas from "./PainelLinhas";

type Falha = { semCopia: boolean };

/** Biblioteca de tipologias: cartões com desenho, filtros no aparelho, linhas de alumínio e "Usar". */
export default function Biblioteca() {
  const online = useOnline();
  const roteador = useRouter();
  const [dados, setDados] = useState<DadosBiblioteca | null>(null);
  const [daCopia, setDaCopia] = useState(false);
  const [falha, setFalha] = useState<Falha | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [filtro, setFiltro] = useState<Filtro>("TODAS");
  const [confirmando, setConfirmando] = useState<number | null>(null);
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const emAcao = useRef(false);
  const usar = useMemo(() => criarUsar((e) => roteador.push(e)), [roteador]);

  const carregar = useCallback(async () => {
    const r = await carregarBiblioteca();
    if (r.estado === "sessao") return expirarSessao(MSG.sessao);
    if (r.estado === "ok") {
      setDados(r.dados);
      setDaCopia(r.local);
      setFalha(null);
    } else if (r.estado === "semCopia") {
      setFalha({ semCopia: true });
    } else {
      if (r.dados) setDados(r.dados);
      setFalha({ semCopia: false });
    }
    setCarregando(false);
  }, []);

  useEffect(() => {
    // Volta do cadastro: abre no filtro Minhas.
    const inicial = consumirFiltroInicial();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (inicial) setFiltro(inicial);
  }, []);

  useEffect(() => {
    // Primeira carga e mudança da conexão: servidor com conexão, cópia do aparelho sem ela.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void carregar();
  }, [online, carregar]);

  async function excluir(id: number) {
    if (emAcao.current) return;
    setAviso("");
    if (!navigator.onLine) return setAviso(MSG_TIPOLOGIAS.semConexaoSalvar);
    emAcao.current = true;
    setOcupado(true);
    const r = await excluirTipologia(id);
    if (r.ok) {
      removerTipologiaLocal(id);
      setDados((d) => (d ? { ...d, tipologias: d.tipologias.filter((t) => t.id !== id) } : d));
      setConfirmando(null);
      notificar(r.mensagem || MSG_TIPOLOGIAS.excluida);
    } else if (r.tipo === "sessao") {
      expirarSessao(MSG.sessao);
    } else {
      setAviso(textoDaFalha(r));
    }
    emAcao.current = false;
    setOcupado(false);
  }

  const visiveis = dados ? filtrarTipologias(dados.tipologias, filtro) : [];

  return (
    <>
      <h2>Tipologias</h2>
      <p className="sub">Projetos prontos e os da Arte Vidros</p>

      <Link href="/sistema/tipologias/nova" className="btn block nova-tipologia">
        + Nova tipologia
      </Link>

      {!online && dados && daCopia && (
        <div className="aviso" role="status">
          {MSG_TIPOLOGIAS.semConexao}
        </div>
      )}
      {falha && (
        <div className={falha.semCopia ? "aviso" : "erro"} role={falha.semCopia ? "status" : "alert"}>
          {falha.semCopia ? MSG_TIPOLOGIAS.semCopia : MSG_TIPOLOGIAS.falha}{" "}
          {(online || !falha.semCopia) && (
            <button type="button" className="lnk" onClick={() => void carregar()}>
              Tentar de novo
            </button>
          )}
        </div>
      )}
      {aviso && (
        <div className="erro" role="alert">
          {aviso}
        </div>
      )}
      {carregando && !falha && (
        <p className="sub" role="status">
          Carregando tipologias…
        </p>
      )}

      {dados && (
        <>
          <FiltrosTipologia valor={filtro} onMudar={setFiltro} />
          {filtro === "ALUMINIO" && <PainelLinhas linhas={dados.linhas} />}
          {filtro === "MINHAS" && visiveis.length === 0 && <p className="sub">{MSG_TIPOLOGIAS.minhasVazio}</p>}
          {filtro !== "MINHAS" && visiveis.length === 0 && <p className="sub">{MSG_TIPOLOGIAS.vazioFiltro}</p>}
          <div className="tip-grid">
            {visiveis.map((t) => (
              <CartaoTipologia
                key={t.id}
                tipologia={t}
                onUsar={usar}
                onExcluir={(id) => {
                  setAviso("");
                  setConfirmando(id);
                }}
                extra={
                  confirmando === t.id ? (
                    <ConfirmarExclusao
                      nome={t.nome}
                      ocupado={ocupado}
                      onCancelar={() => setConfirmando(null)}
                      onExcluir={() => void excluir(t.id)}
                    />
                  ) : undefined
                }
              />
            ))}
          </div>
        </>
      )}
    </>
  );
}
