"use client";
import { useEffect, useRef, useState } from "react";
import AssinaturaCampo, { type FalhaAssinar } from "@/components/proposta/AssinaturaCampo";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { buscarGuia, marcarEtapa, registrarEntrega } from "@/lib/guiaObra/api";
import { dataHoraBr, MSG_GUIA, type GuiaObra as Guia, type Lista } from "@/lib/guiaObra/tipos";
import { textoDaFalha } from "@/lib/recurso";
import { useOnline } from "@/lib/useOnline";
import Checklist from "./Checklist";

type Carga = { estado: "carregando" } | { estado: "erro"; mensagem: string } | { estado: "ok" };

function comMarca(listas: Lista[], etapaId: number, concluida: boolean): Lista[] {
  return listas.map((l) => {
    if (!l.etapas.some((e) => e.id === etapaId)) return l;
    const etapas = l.etapas.map((e) => (e.id === etapaId ? { ...e, concluida } : e));
    return { ...l, etapas, concluidas: etapas.filter((e) => e.concluida).length };
  });
}

/**
 * Aba "Guia instalador/cliente" do relatório do orçamento Aprovado (HU-18): duas listas de etapas, marcação salva
 * na hora, assinatura final de entrega (definitiva) e leitura somente depois da entrega. Tudo exige conexão.
 */
export default function GuiaObra({ idServidor }: { idServidor: number | null }) {
  const online = useOnline();
  const [carga, setCarga] = useState<Carga>({ estado: "carregando" });
  const [guia, setGuia] = useState<Guia | null>(null);
  const [aviso, setAviso] = useState("");
  const [imagem, setImagem] = useState<string | null>(null);
  const [erroEntrega, setErroEntrega] = useState("");
  const [registrando, setRegistrando] = useState(false);
  const fila = useRef<Promise<void>>(Promise.resolve());
  const trava = useRef(false);

  useEffect(() => {
    let vivo = true;
    (async () => {
      if (idServidor === null) return vivo && setCarga({ estado: "erro", mensagem: MSG_GUIA.sincronizar });
      if (!navigator.onLine) return vivo && setCarga({ estado: "erro", mensagem: MSG_GUIA.semConexaoVer });
      const r = await buscarGuia(idServidor);
      if (!vivo) return;
      if (r.ok) {
        setGuia(r.dados);
        return setCarga({ estado: "ok" });
      }
      if (r.tipo === "sessao") return expirarSessao(MSG.sessao);
      setCarga({ estado: "erro", mensagem: textoDaFalha(r) });
    })();
    return () => {
      vivo = false;
    };
  }, [idServidor]);

  if (carga.estado === "carregando") return <p className="splash">Carregando...</p>;
  if (carga.estado === "erro" || !guia || idServidor === null) {
    return (
      <div className="aviso" role="alert">
        {carga.estado === "erro" ? carga.mensagem : MSG_GUIA.carregar}
      </div>
    );
  }
  const id = idServidor;
  const g = guia;
  const entregue = g.entrega !== null;
  const todasConcluidas = g.listas.every((l) => l.etapas.every((e) => e.concluida));

  function marcar(etapaId: number, concluida: boolean) {
    setAviso("");
    if (entregue) return;
    if (!navigator.onLine) return setAviso(MSG_GUIA.semConexaoMarcar);
    setGuia((a) => (a ? { ...a, listas: comMarca(a.listas, etapaId, concluida) } : a));
    // Os toques de uma mesma sessão seguem em fila: o estado final é o do último toque.
    fila.current = fila.current.then(async () => {
      const r = await marcarEtapa(id, etapaId, concluida);
      if (r.ok) {
        setGuia((a) => (a ? { ...a, podeAssinar: r.dados.podeAssinar } : a));
        return;
      }
      if (r.tipo === "sessao") return expirarSessao(MSG.sessao);
      setGuia((a) => (a ? { ...a, listas: comMarca(a.listas, etapaId, !concluida) } : a));
      if (r.tipo === "conflito") {
        const atual = await buscarGuia(id);
        if (atual.ok) setGuia(atual.dados);
      }
      setAviso(r.tipo === "rede" ? MSG_GUIA.semConexaoMarcar : textoDaFalha(r));
    });
  }

  async function pedirConfirmacao(png: string): Promise<FalhaAssinar | null> {
    setErroEntrega("");
    setImagem(png);
    return null;
  }

  async function confirmar() {
    if (trava.current || !imagem) return;
    setErroEntrega("");
    if (!navigator.onLine) return setErroEntrega(MSG_GUIA.semConexaoAssinar);
    trava.current = true;
    setRegistrando(true);
    const r = await registrarEntrega(id, imagem);
    trava.current = false;
    setRegistrando(false);
    if (r.ok) {
      setImagem(null);
      return setGuia((a) => (a ? { ...a, podeAssinar: false, entrega: r.dados } : a));
    }
    if (r.tipo === "sessao") return expirarSessao(MSG.sessao);
    if (r.tipo === "conflito") {
      const atual = await buscarGuia(id);
      if (atual.ok) setGuia(atual.dados);
      return setImagem(null);
    }
    setErroEntrega(textoDaFalha(r));
  }

  return (
    <>
      <h3 className="guia-titulo">{`Guia da obra ${g.numero}`}</h3>
      {g.tipoGuia === "VIDRO" && (
        <div className="aviso" role="status">
          {MSG_GUIA.soVidro}
        </div>
      )}
      {entregue && (
        <>
          <p className="guia-entrega">{`Entregue em ${dataHoraBr(g.entrega!.assinadoEm)}`}</p>
          <div className="aviso" role="status">
            {MSG_GUIA.somenteLeitura}
          </div>
        </>
      )}
      {g.listas.map((l) => (
        <Checklist
          key={l.lista}
          titulo={l.titulo}
          etapas={l.etapas}
          concluidas={l.concluidas}
          total={l.total}
          somenteLeitura={entregue}
          onMarcar={marcar}
        />
      ))}
      {aviso && (
        <div className="erro" role="alert">
          {aviso}
        </div>
      )}
      {!entregue &&
        (imagem ? (
          <section className="card guia-confirma" aria-label="Confirmar a entrega">
            <h3>Confirmar a entrega</h3>
            <p>{MSG_GUIA.confirmar}</p>
            {erroEntrega && (
              <div className="erro" role="alert">
                {erroEntrega}
              </div>
            )}
            <div className="form-acoes">
              <button type="button" className="btn ghost" onClick={() => setImagem(null)} disabled={registrando}>
                Voltar
              </button>
              <button type="button" className="btn" onClick={confirmar} disabled={registrando}>
                {registrando ? "Registrando…" : "Confirmar entrega"}
              </button>
            </div>
          </section>
        ) : (
          <AssinaturaCampo
            online={online}
            titulo={MSG_GUIA.tituloAssinatura}
            aceite={null}
            desabilitado={!todasConcluidas}
            motivo={MSG_GUIA.pendentes}
            onAssinar={pedirConfirmacao}
          />
        ))}
    </>
  );
}
