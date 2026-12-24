"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import SeletorOrcamento from "@/components/compras/SeletorOrcamento";
import { formatarMoeda } from "@/lib/decimal";
import { alternarRecibo, baixarPdfContrato, baixarPdfRecibo, buscarContrato, buscarModelo, buscarRecibos } from "@/lib/documentos/api";
import { MSG_DOC, type Contrato, type Modelo, type Recibo, type ResumoRecibos } from "@/lib/documentos/tipos";
import { textoDaFalha } from "@/lib/recurso";
import { useOnline } from "@/lib/useOnline";
import AcoesDocumento from "./AcoesDocumento";
import ContratoPapel from "./ContratoPapel";
import EditorModelo from "./EditorModelo";
import FormGerarContrato from "./FormGerarContrato";
import ReciboForm from "./ReciboForm";
import ReciboPapel from "./ReciboPapel";

type Aba = "contrato" | "recibo";
type Carga = { estado: "vazio" } | { estado: "carregando" } | { estado: "erro"; mensagem: string } | { estado: "ok" };

function percentual(v: string): string {
  return v.includes(".") ? v.replace(/0+$/, "").replace(/\.$/, "") : v;
}

/** "Entrada de 50%" para o primeiro recibo e "Pagamento" nos demais. */
function referenciaSugerida(resumo: ResumoRecibos, contrato: Contrato | null): string {
  if (resumo.recibos.some((r) => r.ativo)) return "Pagamento";
  return `Entrada de ${contrato ? percentual(contrato.entradaPercentual).replace(".", ",") : "50"}%`;
}

/**
 * Contratos e recibos de um orçamento aprovado (HU-27): contrato com modelo editável, recibos numerados, PDF e
 * envio por WhatsApp. Tudo exige conexão; nada é guardado no aparelho além do que está na tela.
 */
export default function Documentos({ orcamentoInicial }: { orcamentoInicial: number | null }) {
  const online = useOnline();
  const [orcamento, setOrcamento] = useState<number | null>(orcamentoInicial);
  const [aba, setAba] = useState<Aba>("contrato");
  const [carga, setCarga] = useState<Carga>({ estado: "vazio" });
  const [modelo, setModelo] = useState<Modelo | null>(null);
  const [contrato, setContrato] = useState<Contrato | null>(null);
  const [resumo, setResumo] = useState<ResumoRecibos | null>(null);
  const [regerar, setRegerar] = useState(false);
  const [editando, setEditando] = useState(false);
  const [ok, setOk] = useState("");
  const [aviso, setAviso] = useState("");
  const [versao, setVersao] = useState(0);
  const trava = useRef(false);

  useEffect(() => {
    if (orcamento === null) return;
    if (!navigator.onLine) return;
    let vivo = true;
    (async () => {
      setCarga((c) => (c.estado === "ok" ? c : { estado: "carregando" }));
      const [m, c, r] = await Promise.all([buscarModelo(), buscarContrato(orcamento), buscarRecibos(orcamento)]);
      if (!vivo) return;
      for (const x of [m, c, r]) {
        if (!x.ok && x.tipo === "sessao") return expirarSessao(MSG.sessao);
      }
      if (!m.ok) return setCarga({ estado: "erro", mensagem: textoDaFalha(m) });
      if (!c.ok) return setCarga({ estado: "erro", mensagem: textoDaFalha(c) });
      if (!r.ok) return setCarga({ estado: "erro", mensagem: textoDaFalha(r) });
      setModelo(m.dados);
      setContrato(c.dados);
      setResumo(r.dados);
      setCarga({ estado: "ok" });
    })();
    return () => {
      vivo = false;
    };
  }, [orcamento, versao]);

  // Ao voltar a conexão, carrega o que ficou pendente; o que já está na tela não é recarregado nem perdido.
  const eraOnline = useRef(online);
  useEffect(() => {
    const voltou = online && !eraOnline.current;
    eraOnline.current = online;
    if (voltou && orcamento !== null && carga.estado !== "ok") setVersao((v) => v + 1);
  }, [online, orcamento, carga.estado]);

  const escolher = useCallback((id: number | null) => {
    setOrcamento(id);
    setOk("");
    setAviso("");
    setRegerar(false);
    setEditando(false);
    setContrato(null);
    setResumo(null);
    setCarga({ estado: "vazio" });
  }, []);

  const recarregarRecibos = useCallback(async () => {
    if (orcamento === null) return;
    const r = await buscarRecibos(orcamento);
    if (r.ok) setResumo(r.dados);
    else if (r.tipo === "sessao") expirarSessao(MSG.sessao);
    else setAviso(textoDaFalha(r));
  }, [orcamento]);

  async function alternar(r: Recibo) {
    if (trava.current) return;
    setOk("");
    setAviso("");
    if (!online || !navigator.onLine) return setAviso(MSG_DOC.semConexao);
    trava.current = true;
    const x = await alternarRecibo(r.id);
    trava.current = false;
    if (!x.ok) return x.tipo === "sessao" ? expirarSessao(MSG.sessao) : setAviso(textoDaFalha(x));
    setOk(r.ativo ? "Recibo cancelado." : "Recibo reativado.");
    await recarregarRecibos();
  }

  return (
    <>
      <h2>Contratos e recibos</h2>
      <p className="sub">Gerados a partir do orçamento aprovado</p>
      {!online && (
        <div className="aviso" role="status">
          {MSG_DOC.semConexao}
        </div>
      )}
      <SeletorOrcamento valor={orcamento} online={online} onEscolher={escolher} />
      {orcamento === null && <p className="vazio">{MSG_DOC.escolha}</p>}

      {orcamento !== null && carga.estado === "carregando" && <p className="splash">Carregando...</p>}
      {orcamento !== null && carga.estado === "erro" && (
        <div className="aviso" role="alert">
          {carga.mensagem}{" "}
          <button type="button" className="lnk" onClick={() => setVersao((v) => v + 1)}>
            Tentar novamente
          </button>
        </div>
      )}

      {orcamento !== null && carga.estado === "ok" && modelo && resumo && (
        <>
          <div className="abas" role="tablist" aria-label="Documentos do orçamento">
            {(["contrato", "recibo"] as const).map((a) => (
              <button key={a} type="button" role="tab" id={`aba-doc-${a}`} aria-selected={aba === a} aria-controls="painel-documentos" className={aba === a ? "on" : ""} onClick={() => setAba(a)}>
                {a === "contrato" ? "Contrato" : "Recibo"}
              </button>
            ))}
          </div>
          {ok && (
            <div className="ok-msg" role="status">
              {ok}
            </div>
          )}
          {aviso && (
            <div className="aviso" role="alert">
              {aviso}
            </div>
          )}
          <div id="painel-documentos" role="tabpanel" aria-labelledby={`aba-doc-${aba}`}>
            {aba === "contrato" ? (
              <>
                {editando ? (
                  <EditorModelo
                    modelo={modelo}
                    onCancelar={() => setEditando(false)}
                    onSalvo={(m, msg) => {
                      setModelo(m);
                      setEditando(false);
                      setOk(msg);
                    }}
                  />
                ) : (
                  <>
                    {contrato && !regerar && (
                      <>
                        <ContratoPapel contrato={contrato} />
                        <AcoesDocumento
                          key={`c${contrato.id}`}
                          buscarPdf={() => baixarPdfContrato(contrato.id)}
                          nomeArquivo={`contrato-orcamento-${contrato.numeroOrcamento}.pdf`}
                          telefone={contrato.whatsappCliente}
                          mensagem={`Segue o contrato do orçamento nº ${contrato.numeroOrcamento} da Arte Vidros.`}
                          online={online}
                        />
                        <button type="button" className="btn ghost block" disabled={!online} onClick={() => { setOk(""); setRegerar(true); }}>
                          Gerar novamente
                        </button>
                      </>
                    )}
                    {(!contrato || regerar) && (
                      <FormGerarContrato
                        key={`f${modelo.versao}`}
                        orcamentoId={orcamento}
                        modelo={modelo}
                        online={online}
                        substitui={contrato !== null}
                        onCancelar={contrato ? () => setRegerar(false) : undefined}
                        onGerado={(c, msg) => {
                          setContrato(c);
                          setRegerar(false);
                          setOk(msg);
                          setAviso("");
                          // O valor sugerido do primeiro recibo depende da entrada do contrato.
                          void recarregarRecibos();
                        }}
                      />
                    )}
                    <button type="button" className="btn ghost block" onClick={() => { setOk(""); setEditando(true); }}>
                      Editar modelo
                    </button>
                  </>
                )}
              </>
            ) : (
              <>
                <div className="card">
                  <h3>Resumo dos recibos</h3>
                  <dl className="papel-dados">
                    <dt>Valor do orçamento</dt>
                    <dd>{formatarMoeda(resumo.valorTotal)}</dd>
                    <dt>Soma dos recibos</dt>
                    <dd>{formatarMoeda(resumo.somaRecibos)}</dd>
                    <dt>Saldo sem recibo</dt>
                    <dd>{formatarMoeda(resumo.saldoSemRecibo)}</dd>
                  </dl>
                </div>
                <ReciboForm
                  key={`r${resumo.recibos.length}-${resumo.somaRecibos}`}
                  orcamentoId={orcamento}
                  resumo={resumo}
                  referenciaInicial={referenciaSugerida(resumo, contrato)}
                  online={online}
                  onGerado={(_, msg) => {
                    setOk(msg);
                    setAviso("");
                    void recarregarRecibos();
                  }}
                />
                {resumo.recibos.length === 0 && <p className="vazio">Nenhum recibo gerado para este orçamento.</p>}
                <ul className="lista-recibos">
                  {resumo.recibos.map((r) => (
                    <li key={r.id} aria-label={`Recibo nº ${r.numero}`}>
                      <ReciboPapel recibo={r} />
                      {r.ativo && (
                        <AcoesDocumento
                          buscarPdf={() => baixarPdfRecibo(r.id)}
                          nomeArquivo={`recibo-${String(r.numero).padStart(4, "0")}.pdf`}
                          telefone={r.whatsappCliente}
                          mensagem={`Segue o recibo nº ${r.numero} da Arte Vidros.`}
                          online={online}
                        />
                      )}
                      <button type="button" className={`btn ghost block${r.ativo ? " perigo-borda" : ""}`} disabled={!online} onClick={() => void alternar(r)}>
                        {r.ativo ? "Cancelar recibo" : "Reativar recibo"}
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </>
      )}
    </>
  );
}
