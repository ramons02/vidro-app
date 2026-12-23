"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { carregarBiblioteca, type Biblioteca as DadosBiblioteca } from "@/lib/tipologias/cache";
import { filtrarTipologias, type Filtro } from "@/lib/tipologias/filtros";
import { MSG_TIPOLOGIAS } from "@/lib/tipologias/tipos";
import { criarUsar } from "@/lib/tipologias/usar";
import { useOnline } from "@/lib/useOnline";
import CartaoTipologia from "./CartaoTipologia";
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
    // Primeira carga e mudança da conexão: servidor com conexão, cópia do aparelho sem ela.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void carregar();
  }, [online, carregar]);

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
              <CartaoTipologia key={t.id} tipologia={t} onUsar={usar} />
            ))}
          </div>
        </>
      )}
    </>
  );
}
