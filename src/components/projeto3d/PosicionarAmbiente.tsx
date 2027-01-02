"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { buscarOrcamento } from "@/lib/orcamentos/api";
import { lerRascunho } from "@/lib/orcamentos/local";
import type { ItemDTO } from "@/lib/orcamentos/tipos";
import { baixarFoto, buscarEstado, enviarFoto, excluirFoto, salvarPosicao } from "@/lib/projeto3d/adminApi";
import { GIRO_MAX, LARGURA_MIN, limitarPosicao, POSICAO_PADRAO, ROTACAO_MAX } from "@/lib/projeto3d/ambiente";
import { conferirArquivo, conferirReduzida, MSG_FOTO, reduzirFoto } from "@/lib/projeto3d/foto";
import { MSG_3D, numero, type FotoAmbiente, type ItemProjeto3d, type Posicao } from "@/lib/projeto3d/tipos";
import { temWebgl } from "@/lib/projeto3d/webgl";
import { listarTipologias } from "@/lib/tipologias/api";
import { ehModelo } from "@/lib/orcamentos/produtos";
import { rotuloDaFamilia } from "@/lib/projeto3d/maquete";
import MaqueteSistema, { type ItemDaMaquete } from "./MaqueteSistema";
import { useOnline } from "@/lib/useOnline";
import "./projeto3d.css";

const Cena3d = dynamic(() => import("./Cena3d"), { ssr: false, loading: () => <div className="cena3d" aria-busy="true" /> });

function paraItem(i: ItemDTO, tipologias?: Map<number, { modelo: string; categoria: string }>): ItemProjeto3d {
  const e = i.esquadria;
  return {
    tipo: e ? "ESQUADRIA" : "VIDRO",
    rotulo: e ? e.tipologiaNome : ehModelo(i.modeloPeca) ? rotuloDaFamilia(i.modeloPeca) : `Vidro ${i.vidroNome}`,
    folhas: e ? e.numFolhas : (i.folhas ?? null),
    corPerfil: e ? e.corNome : null,
    vidro: i.vidroNome,
    larguraCm: numero(i.larguraCm),
    alturaCm: numero(i.alturaCm),
    quantidade: i.quantidade,
    modelo: e ? (tipologias?.get(e.tipologiaId)?.modelo ?? null) : null,
    categoria: e ? (tipologias?.get(e.tipologiaId)?.categoria ?? null) : null,
    modeloPeca: i.modeloPeca ?? null,
    corFerragem: i.corFerragem ?? null,
  };
}

const cortesDe = (i: ItemDTO) => (i.esquadria?.cortes?.length ? i.esquadria.cortes.map((c) => ({ peca: c.peca, perfil: c.perfil, quantidade: c.quantidade, medidaCm: c.medidaCm })) : null);

type Falha = "sessao" | "";

/**
 * Foto do local e posição da peça (HU-28, FR-008, FR-010, FR-015): o administrador anexa uma foto (conferida e reduzida
 * no aparelho; o servidor revalida), escolhe o item e arrasta a peça. Exige conexão.
 */
export default function PosicionarAmbiente({ referencia }: { referencia: string }) {
  const online = useOnline();
  const [id, setId] = useState<number | null | undefined>(undefined);
  const [itens, setItens] = useState<{ id: number; item: ItemProjeto3d; cortes: ItemDaMaquete["cortes"]; dto: ItemDTO }[]>([]);
  const [tipologias, setTipologias] = useState<Map<number, { modelo: string; categoria: string }> | undefined>(undefined);
  const [foto, setFoto] = useState<FotoAmbiente | null>(null);
  const [fotoUrl, setFotoUrl] = useState("");
  const [itemId, setItemId] = useState<number | null>(null);
  const [pos, setPos] = useState<Posicao>(POSICAO_PADRAO);
  const [aviso, setAviso] = useState("");
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [carregado, setCarregado] = useState(false);
  const [webgl, setWebgl] = useState(true);
  const urlBlob = useRef("");

  const trocarFoto = useCallback((blob: Blob | null) => {
    if (urlBlob.current) URL.revokeObjectURL(urlBlob.current);
    urlBlob.current = blob ? URL.createObjectURL(blob) : "";
    setFotoUrl(urlBlob.current);
  }, []);

  const sessao = useCallback((f: Falha) => f === "sessao" && expirarSessao(MSG.sessao), []);

  useEffect(() => {
    const r = lerRascunho(referencia);
    // Resolve o identificador no servidor a partir do endereço, só no aparelho.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setId(r?.idServidor ?? (/^\d+$/.test(referencia) ? Number(referencia) : null));
    setWebgl(temWebgl());
  }, [referencia]);

  useEffect(() => {
    if (id === undefined || id === null || !online) return;
    let vivo = true;
    (async () => {
      const [o, e] = await Promise.all([buscarOrcamento(id), buscarEstado(id)]);
      if (!vivo) return;
      if (!o.ok || !e.ok) {
        if ((!o.ok && o.tipo === "sessao") || (!e.ok && e.tipo === "sessao")) return sessao("sessao");
        return setErro(MSG_3D.ambienteFalha);
      }
      const lista = (o.dados?.itens ?? []).map((i) => ({ id: i.id, item: paraItem(i), cortes: cortesDe(i), dto: i }));
      setItens(lista);
      setFoto(e.dados.foto);
      const p = e.dados.posicao;
      setItemId(p && lista.some((i) => i.id === p.itemId) ? p.itemId : (lista[0]?.id ?? null));
      if (p) setPos(limitarPosicao(p));
      if (e.dados.foto) {
        const f = await baixarFoto(id);
        if (vivo && f.ok) trocarFoto(f.blob);
      }
      if (vivo) setCarregado(true);
    })();
    return () => {
      vivo = false;
    };
  }, [id, online, sessao, trocarFoto]);

  useEffect(() => {
    if (!online) return;
    let vivo = true;
    void listarTipologias().then((r) => {
      if (vivo && r.ok && r.dados) setTipologias(new Map(r.dados.map((t) => [t.id, { modelo: t.modelo, categoria: t.categoria }])));
    });
    return () => {
      vivo = false;
    };
  }, [online]);

  useEffect(
    () => () => {
      if (urlBlob.current) URL.revokeObjectURL(urlBlob.current);
    },
    [],
  );

  async function anexar(arquivo: File | undefined) {
    if (!arquivo || id === null || id === undefined || ocupado) return;
    setAviso("");
    setErro("");
    const invalido = conferirArquivo(arquivo);
    if (invalido) return setErro(invalido);
    setOcupado(true);
    try {
      const reduzida = await reduzirFoto(arquivo);
      const grande = conferirReduzida(reduzida);
      if (grande) return setErro(grande);
      const r = await enviarFoto(id, reduzida, arquivo.name.replace(/\.[^.]+$/, "") + (reduzida.type === "image/png" ? ".png" : ".jpg"));
      if (!r.ok) {
        if (r.tipo === "sessao") return sessao("sessao");
        return setErro(r.mensagem);
      }
      setAviso(r.mensagem || "Foto salva.");
      setFoto(r.dados);
      setPos(POSICAO_PADRAO);
      trocarFoto(reduzida);
    } catch {
      setErro(MSG_FOTO);
    } finally {
      setOcupado(false);
    }
  }

  async function remover() {
    if (id === null || id === undefined || ocupado) return;
    setOcupado(true);
    setAviso("");
    setErro("");
    const r = await excluirFoto(id);
    setOcupado(false);
    setConfirmando(false);
    if (!r.ok) {
      if (r.tipo === "sessao") return sessao("sessao");
      return setErro(r.mensagem);
    }
    setAviso(r.mensagem || "Foto excluída.");
    setFoto(null);
    setPos(POSICAO_PADRAO);
    trocarFoto(null);
  }

  async function salvar() {
    if (id === null || id === undefined || itemId === null || ocupado) return;
    setOcupado(true);
    setAviso("");
    setErro("");
    const r = await salvarPosicao(id, itemId, limitarPosicao(pos));
    setOcupado(false);
    if (!r.ok) {
      if (r.tipo === "sessao") return sessao("sessao");
      return setErro(r.tipo === "erro" ? MSG_3D.ambienteFalha : r.mensagem);
    }
    setAviso(r.mensagem || "Posição salva.");
  }

  const ajustar = (campo: keyof Posicao, v: number) => setPos((p) => limitarPosicao({ ...p, [campo]: v }));
  const itensMaquete = useMemo<ItemDaMaquete[]>(() => itens.map((i) => ({ id: i.id, item: paraItem(i.dto, tipologias), cortes: i.cortes })), [itens, tipologias]);
  const escolhido = itensMaquete.find((i) => i.id === itemId)?.item ?? null;
  const voltar = (
    <Link href={`/sistema/orcamentos/${referencia}/proposta`} className="btn ghost block">
      Voltar à proposta
    </Link>
  );

  if (id === undefined) return <p className="splash">Carregando...</p>;
  if (id === null)
    return (
      <>
        <h2>Foto do local</h2>
        <p className="aviso" role="status">
          {MSG_3D.qrSincronizar}
        </p>
        {voltar}
      </>
    );

  return (
    <>
      <h2>Foto do local</h2>
      <p className="aviso" role="note">
        {MSG_3D.avisoFoto}
      </p>
      {!online && (
        <p className="aviso" role="status">
          {MSG_3D.ambienteSemConexao}
        </p>
      )}
      {aviso && (
        <p className="aviso aviso-ok" role="status">
          {aviso}
        </p>
      )}
      {erro && (
        <p className="aviso" role="alert">
          {erro}
        </p>
      )}
      {online && carregado && itensMaquete.length > 0 && <MaqueteSistema itens={itensMaquete} webgl={webgl} onFalha={() => setWebgl(false)} />}
      {online && (
        <div className="p3d-bloco">
          <label htmlFor="foto-local">Foto do local</label>
          <input
            id="foto-local"
            type="file"
            className="f"
            accept="image/jpeg,image/png"
            disabled={ocupado}
            onChange={(e) => {
              void anexar(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </div>
      )}
      {online && foto && escolhido && carregado && fotoUrl && (
        <div className="p3d-bloco">
          <div>
            <label htmlFor="item-ambiente">Item</label>
            <select id="item-ambiente" className="f" value={itemId ?? ""} onChange={(e) => setItemId(Number(e.target.value))}>
              {itensMaquete.map((i, n) => (
                <option key={i.id} value={i.id}>
                  Item {n + 1} de {itens.length}: {i.item.rotulo}
                </option>
              ))}
            </select>
          </div>
          {webgl ? (
            <Cena3d
              item={escolhido}
              reinicio={0}
              onFalha={() => setWebgl(false)}
              ambiente={{ fotoUrl, larguraPx: foto.larguraPx, alturaPx: foto.alturaPx, posicao: pos, onMover: (x, y) => setPos((p) => limitarPosicao({ ...p, x, y })) }}
            />
          ) : (
            <p className="aviso" role="status">
              {MSG_3D.semWebgl}
            </p>
          )}
          <p className="p3d-nota">Arraste a peça sobre a foto.</p>
          <div className="p3d-ajustes">
            <div>
              <label htmlFor="amb-tamanho">Tamanho</label>
              <input id="amb-tamanho" type="range" min={LARGURA_MIN} max={1} step={0.01} value={pos.largura} onChange={(e) => ajustar("largura", Number(e.target.value))} />
            </div>
            <div>
              <label htmlFor="amb-rotacao">Rotação</label>
              <input id="amb-rotacao" type="range" min={-ROTACAO_MAX} max={ROTACAO_MAX} step={1} value={pos.rotacao} onChange={(e) => ajustar("rotacao", Number(e.target.value))} />
            </div>
            <div>
              <label htmlFor="amb-giro">Giro lateral</label>
              <input id="amb-giro" type="range" min={-GIRO_MAX} max={GIRO_MAX} step={1} value={pos.giro} onChange={(e) => ajustar("giro", Number(e.target.value))} />
            </div>
          </div>
          {confirmando ? (
            <div className="p3d-acoes">
              <button type="button" className="btn perigo" disabled={ocupado} onClick={() => void remover()}>
                Confirmar exclusão
              </button>
              <button type="button" className="btn ghost" disabled={ocupado} onClick={() => setConfirmando(false)}>
                Cancelar
              </button>
            </div>
          ) : (
            <div className="p3d-acoes">
              <button type="button" className="btn" disabled={ocupado} onClick={() => void salvar()}>
                Salvar posição
              </button>
              <button type="button" className="btn ghost perigo-borda" disabled={ocupado} onClick={() => setConfirmando(true)}>
                Excluir foto
              </button>
            </div>
          )}
        </div>
      )}
      {voltar}
    </>
  );
}
