"use client";
import { useEffect, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { linkWhatsapp } from "@/lib/clientes/telefone";
import { atualizarFolgas, baixarPdfTempera, buscarProjeto, registrarEnvio } from "@/lib/projetoTempera/api";
import {
  areaBr,
  cmBr,
  dataHoraBr,
  mensagemWhatsapp,
  MSG_FORA,
  MSG_TEMPERA,
  ROTULO_CANAL,
  ROTULO_LAPIDACAO,
  type CanalEnvio,
  type Grupo,
  type Peca,
  type ProjetoTempera as Projeto,
} from "@/lib/projetoTempera/tipos";
import { textoDaFalha } from "@/lib/recurso";
import LapidacaoForm from "./LapidacaoForm";

type Carga = { estado: "carregando" } | { estado: "erro"; mensagem: string } | { estado: "ok" };

const chaveGrupo = (g: Grupo) => (g.fornecedor ? String(g.fornecedor.id) : "sem");
const nomeGrupo = (g: Grupo) => g.fornecedor?.nome ?? MSG_TEMPERA.semFornecedor;

/** Abre uma aba em branco no toque, antes da espera da rede, para o navegador não bloquear o pop-up. */
function abrirAba(): Window | null {
  const aba = window.open("about:blank", "_blank");
  if (aba) aba.opener = null;
  return aba;
}

/** Entrega o arquivo: compartilhamento nativo em aparelho de toque que aceita arquivos; do contrário, download. */
async function entregarArquivo(blob: Blob, nome: string, compartilhar: boolean): Promise<"ok" | "cancelado"> {
  const arquivo = new File([blob], nome, { type: "application/pdf" });
  if (compartilhar && navigator.maxTouchPoints > 0 && typeof navigator.canShare === "function" && navigator.canShare({ files: [arquivo] })) {
    try {
      await navigator.share({ files: [arquivo], title: nome });
      return "ok";
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return "cancelado";
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return "ok";
}

function LinhaPeca({ p, onEditar }: { p: Peca; onEditar: () => void }) {
  return (
    <li className="tempera-peca">
      <div className="tempera-peca-topo">
        <strong>{p.peca}</strong>
        <span className="pill p-blue">{p.quantidade} un</span>
      </div>
      <dl>
        <dt>Medida</dt>
        <dd>{`${cmBr(p.larguraCm)} x ${cmBr(p.alturaCm)} cm`}</dd>
        <dt>Espessura</dt>
        <dd>{p.espessuraMm === null ? "Não informada" : `${p.espessuraMm} mm`}</dd>
        <dt>Tipo</dt>
        <dd>{p.tipoVidro}</dd>
        <dt>Lapidação</dt>
        <dd>{ROTULO_LAPIDACAO[p.lapidacao]}</dd>
        <dt>Furos</dt>
        <dd>
          {p.furosQuantidade === 0
            ? "Sem furos"
            : `${p.furosQuantidade} ${p.furosQuantidade === 1 ? "furo" : "furos"} de ${cmBr(p.furoDiametroMm ?? "")} mm`}
        </dd>
        <dt>Área</dt>
        <dd>{`${areaBr(p.areaM2)} m²`}</dd>
      </dl>
      {p.observacao && <p className="sub">{p.observacao}</p>}
      {p.descontoVidroLarguraCm !== null && p.descontoVidroAlturaCm !== null && (
        <p className="sub">{`Folgas de vidro usadas: ${cmBr(p.descontoVidroLarguraCm)} x ${cmBr(p.descontoVidroAlturaCm)} cm`}</p>
      )}
      {p.erro && (
        <div className="erro" role="status">
          {p.erro}
        </div>
      )}
      <button type="button" className="btn ghost" onClick={onEditar}>
        Editar lapidação e furos
      </button>
    </li>
  );
}

/**
 * Aba "Projeto p/ têmpera" do relatório do orçamento Aprovado (HU-16): lista por fornecedor, lapidação e furos,
 * folgas guardadas e envio por PDF ou WhatsApp. A lista é montada pela API a cada abertura; tudo exige conexão.
 */
export default function ProjetoTempera({ idServidor }: { idServidor: number | null }) {
  const [carga, setCarga] = useState<Carga>({ estado: "carregando" });
  const [projeto, setProjeto] = useState<Projeto | null>(null);
  const [aviso, setAviso] = useState("");
  const [info, setInfo] = useState("");
  const [editando, setEditando] = useState<number | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [grupoSel, setGrupoSel] = useState("");
  const [canal, setCanal] = useState<CanalEnvio>("PDF");
  const [ocupado, setOcupado] = useState(false);
  const [linkWa, setLinkWa] = useState("");
  const trava = useRef(false);

  useEffect(() => {
    let vivo = true;
    (async () => {
      if (idServidor === null) return vivo && setCarga({ estado: "erro", mensagem: MSG_TEMPERA.sincronizar });
      if (!navigator.onLine) return vivo && setCarga({ estado: "erro", mensagem: MSG_TEMPERA.semConexaoVer });
      const r = await buscarProjeto(idServidor);
      if (!vivo) return;
      if (r.ok) {
        setProjeto(r.dados);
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
  if (carga.estado === "erro" || !projeto || idServidor === null) {
    return (
      <div className="aviso" role="alert">
        {carga.estado === "erro" ? carga.mensagem : MSG_TEMPERA.carregar}
      </div>
    );
  }
  const id = idServidor;
  const p = projeto;
  const temEnvio = p.envios.length > 0;
  const gruposComPecas = p.grupos.filter((g) => g.pecas.length > 0);
  const grupoAtual = gruposComPecas.find((g) => chaveGrupo(g) === grupoSel) ?? gruposComPecas[0];
  const semWhatsapp = !!grupoAtual && !linkWhatsapp(grupoAtual.fornecedor?.whatsapp);
  const canalEfetivo: CanalEnvio = canal === "WHATSAPP" && semWhatsapp ? "PDF" : canal;
  const mostraFolgas = p.avisos.length > 0 || p.grupos.some((g) => g.pecas.some((x) => x.descontoVidroLarguraCm !== null));

  function trocarPeca(nova: Peca, mensagem: string) {
    setProjeto((a) =>
      a ? { ...a, grupos: a.grupos.map((g) => ({ ...g, pecas: g.pecas.map((x) => (x.itemId === nova.itemId ? nova : x)) })) } : a,
    );
    setEditando(null);
    setAviso("");
    setInfo(mensagem);
  }

  async function atualizar() {
    if (trava.current) return;
    setAviso("");
    setInfo("");
    if (!navigator.onLine) return setAviso(MSG_TEMPERA.semConexaoFolgas);
    trava.current = true;
    setOcupado(true);
    const r = await atualizarFolgas(id);
    trava.current = false;
    setOcupado(false);
    if (r.ok) {
      setProjeto(r.dados);
      setEditando(null);
      return setInfo(r.mensagem || "Folgas atualizadas.");
    }
    if (r.tipo === "sessao") return expirarSessao(MSG.sessao);
    setAviso(textoDaFalha(r));
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (trava.current || !grupoAtual) return;
    setAviso("");
    setInfo("");
    setLinkWa("");
    if (!navigator.onLine) return setAviso(MSG_TEMPERA.semConexaoEnvio);
    const fornecedorId = grupoAtual.fornecedor?.id ?? null;
    const whats = canalEfetivo === "WHATSAPP" ? linkWhatsapp(grupoAtual.fornecedor?.whatsapp) : null;
    trava.current = true;
    setOcupado(true);
    const aba = whats ? abrirAba() : null;
    const fim = (mensagem: string) => {
      aba?.close();
      trava.current = false;
      setOcupado(false);
      setAviso(mensagem);
    };
    const pdf = await baixarPdfTempera(id, fornecedorId);
    if (!pdf.ok) {
      if (pdf.tipo === "sessao") {
        aba?.close();
        return expirarSessao(MSG.sessao);
      }
      return fim(pdf.mensagem);
    }
    if ((await entregarArquivo(pdf.blob, pdf.nome, canalEfetivo === "PDF")) === "cancelado") {
      trava.current = false;
      setOcupado(false);
      aba?.close();
      return;
    }
    const r = await registrarEnvio(id, fornecedorId, canalEfetivo);
    if (!r.ok) {
      if (r.tipo === "sessao") {
        aba?.close();
        return expirarSessao(MSG.sessao);
      }
      return fim(textoDaFalha(r));
    }
    if (whats) {
      const url = `${whats}?text=${encodeURIComponent(mensagemWhatsapp(p, grupoAtual))}`;
      if (aba) aba.location.href = url;
      else setLinkWa(url);
    }
    setProjeto((a) => (a ? { ...a, envios: [r.dados, ...a.envios] } : a));
    setEnviando(false);
    setInfo(r.mensagem || "Envio registrado.");
    // O formulário fecha: um segundo toque logo depois não encontra o botão de envio.
    trava.current = false;
    setOcupado(false);
  }

  const historico = [...p.envios].sort((a, b) => new Date(b.enviadoEm).getTime() - new Date(a.enviadoEm).getTime());

  return (
    <>
      <h3 className="tempera-titulo">{`Projeto para têmpera ${p.numero}`}</h3>
      {p.itensForaDaTempera > 0 && (
        <div className="aviso" role="status">
          {MSG_FORA(p.itensForaDaTempera)}
        </div>
      )}
      {p.avisos.map((a) => (
        <div className="aviso" role="status" key={a}>
          {a}
        </div>
      ))}
      {p.grupos.length === 0 ? (
        <div className="aviso" role="status">
          {MSG_TEMPERA.vazio}
        </div>
      ) : (
        <>
          {p.grupos.map((g) => (
            <section className="card tempera-grupo" key={chaveGrupo(g)} aria-label={nomeGrupo(g)}>
              <h3>{nomeGrupo(g)}</h3>
              <ul className="tempera-lista">
                {g.pecas.map((x) =>
                  editando === x.itemId ? (
                    <li key={x.itemId}>
                      <LapidacaoForm orcamentoId={id} peca={x} onSalvo={trocarPeca} onCancelar={() => setEditando(null)} />
                    </li>
                  ) : (
                    <LinhaPeca key={x.itemId} p={x} onEditar={() => setEditando(x.itemId)} />
                  ),
                )}
              </ul>
              <p className="tempera-area">{`Área do fornecedor: ${areaBr(g.areaTotalM2)} m²`}</p>
            </section>
          ))}
          <p className="tempera-area tempera-total">{`Área total: ${areaBr(p.areaTotalM2)} m²`}</p>
        </>
      )}
      {info && (
        <div className="aviso" role="status">
          {info}
        </div>
      )}
      {aviso && (
        <div className="erro" role="alert">
          {aviso}
        </div>
      )}
      {mostraFolgas && (
        <>
          <button type="button" className="btn ghost block" onClick={atualizar} disabled={ocupado || temEnvio}>
            Atualizar folgas da linha
          </button>
          {temEnvio && <p className="sub">{MSG_TEMPERA.envioRegistrado}</p>}
        </>
      )}
      {enviando && grupoAtual ? (
        <form className="card" onSubmit={enviar} aria-label="Enviar para a têmpera">
          <h3>Enviar para a têmpera</h3>
          {gruposComPecas.length > 1 ? (
            <div className="campo">
              <label htmlFor="tempera-fornecedor">Fornecedor</label>
              <select id="tempera-fornecedor" className="f" value={chaveGrupo(grupoAtual)} onChange={(e) => setGrupoSel(e.target.value)}>
                {gruposComPecas.map((g) => (
                  <option key={chaveGrupo(g)} value={chaveGrupo(g)}>
                    {nomeGrupo(g)}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <p className="sub">{`Fornecedor: ${nomeGrupo(grupoAtual)}`}</p>
          )}
          <fieldset className="tempera-canais">
            <legend>Canal</legend>
            {(["PDF", "WHATSAPP"] as CanalEnvio[]).map((c) => (
              <label key={c} className="tempera-canal">
                <input
                  type="radio"
                  name="canal"
                  checked={canalEfetivo === c}
                  disabled={c === "WHATSAPP" && semWhatsapp}
                  onChange={() => setCanal(c)}
                />
                {ROTULO_CANAL[c]}
              </label>
            ))}
          </fieldset>
          {semWhatsapp && <p className="sub">{MSG_TEMPERA.semWhatsapp}</p>}
          <div className="form-acoes">
            <button type="button" className="btn ghost" onClick={() => setEnviando(false)} disabled={ocupado}>
              Cancelar
            </button>
            <button type="submit" className="btn" disabled={ocupado || !p.podeEnviar}>
              {ocupado ? "Enviando…" : "Enviar"}
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          className="btn block"
          disabled={!p.podeEnviar || gruposComPecas.length === 0 || ocupado}
          onClick={() => {
            setAviso("");
            setInfo("");
            setEnviando(true);
          }}
        >
          Enviar para a têmpera
        </button>
      )}
      {linkWa && (
        <a className="btn ghost block" href={linkWa} target="_blank" rel="noopener noreferrer">
          Abrir WhatsApp
        </a>
      )}
      {historico.length > 0 && (
        <section className="card tempera-envios" aria-label="Envios registrados">
          <h3>Envios registrados</h3>
          <ul>
            {historico.map((x) => (
              <li key={x.id}>{`${dataHoraBr(x.enviadoEm)} por ${ROTULO_CANAL[x.canal]} para ${x.fornecedor}`}</li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
