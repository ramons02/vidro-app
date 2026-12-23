"use client";
import Link from "next/link";
import { useId, useMemo, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { ordenarPorNome } from "@/lib/clientes/normalizarBusca";
import { limitarEntradaDecimal, paraCampo } from "@/lib/decimal";
import type { LinhaAluminio } from "@/lib/linhas/tipos";
import { criarTipologia } from "@/lib/tipologias/api";
import {
  MSG_TIPOLOGIAS,
  ROTULO_CATEGORIA,
  ROTULO_MODELO,
  type CategoriaTipologia,
  type ModeloTipologia,
  type Tipologia,
} from "@/lib/tipologias/tipos";
import { lerDesconto, lerTrespasse, validarTipologia, type CampoTipologia, type ErrosTipologia } from "@/lib/tipologias/validar";
import { textoDaFalha } from "@/lib/recurso";
import DesenhoTipologia from "./DesenhoTipologia";
import PreviaListaCorte from "./PreviaListaCorte";

const CATEGORIAS = Object.keys(ROTULO_CATEGORIA) as CategoriaTipologia[];
const MODELOS = Object.keys(ROTULO_MODELO) as ModeloTipologia[];

function limitarFolhas(n: number): number {
  return Math.min(8, Math.max(1, n));
}

/**
 * Formulário de nova tipologia: nome, categoria, folhas, modelo e, em alumínio, linha, trespasse, desconto e meia esquadria.
 * O desenho e a prévia da lista de corte usam só o aparelho; salvar exige conexão.
 */
export default function FormularioTipologia({
  linhas,
  onSalvo,
  onCancelar,
}: {
  linhas: LinhaAluminio[];
  onSalvo: (t: Tipologia, mensagem: string) => void;
  onCancelar: () => void;
}) {
  const id = useId();
  const ativas = useMemo(() => ordenarPorNome(linhas.filter((l) => l.ativo)), [linhas]);
  const [nome, setNome] = useState("");
  const [categoria, setCategoria] = useState<CategoriaTipologia>("ALUMINIO");
  const [folhasTexto, setFolhasTexto] = useState("2");
  const [modelo, setModelo] = useState<ModeloTipologia>("JANELA");
  const [linhaEscolhida, setLinhaEscolhida] = useState<number | null>(null);
  // Nulos significam "valor da linha": trocar a linha descarta a edição anterior.
  const [trespasseEditado, setTrespasseEditado] = useState<string | null>(null);
  const [descontoEditado, setDescontoEditado] = useState<string | null>(null);
  const [meia, setMeia] = useState(true);
  const [erros, setErros] = useState<ErrosTipologia>({});
  const [geral, setGeral] = useState("");
  const [enviando, setEnviando] = useState(false);
  const emEnvio = useRef(false);

  const aluminio = categoria === "ALUMINIO";
  const linha = ativas.find((l) => l.id === linhaEscolhida) ?? ativas[0] ?? null;
  const trespasse = trespasseEditado ?? (linha ? paraCampo(linha.trespasseCm) : "");
  const desconto = descontoEditado ?? (linha ? paraCampo(linha.descontoAlturaCm) : "");
  const folhas = limitarFolhas(parseInt(folhasTexto, 10) || 1);
  const semLinha = aluminio && ativas.length === 0;

  function trocarCategoria(c: CategoriaTipologia) {
    setCategoria(c);
    // Os campos de alumínio são descartados fora de Alumínio e recomeçam com os padrões ao voltar.
    setLinhaEscolhida(null);
    setTrespasseEditado(null);
    setDescontoEditado(null);
    setMeia(true);
    setErros({});
  }

  function trocarLinha(valor: number) {
    setLinhaEscolhida(valor);
    setTrespasseEditado(null);
    setDescontoEditado(null);
  }

  function mudarFolhas(texto: string) {
    const digitos = texto.replace(/\D/g, "").slice(0, 2);
    setFolhasTexto(digitos !== "" && parseInt(digitos, 10) > 8 ? "8" : digitos);
  }

  const t = lerTrespasse(trespasse);
  const d = lerDesconto(desconto);
  const previaValida = t.ok && d.ok;

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (emEnvio.current) return;
    setGeral("");
    const v = validarTipologia({
      nome,
      categoria,
      folhas,
      modelo,
      linhaId: linha?.id ?? null,
      trespasse,
      desconto,
      meiaEsquadria: meia,
    });
    setErros(v.erros);
    if (!v.dados || semLinha) return;
    if (!navigator.onLine) {
      setGeral(MSG_TIPOLOGIAS.semConexaoSalvar);
      return;
    }
    emEnvio.current = true;
    setEnviando(true);
    const r = await criarTipologia(v.dados);
    if (r.ok) {
      onSalvo(r.dados, r.mensagem || MSG_TIPOLOGIAS.cadastrada);
      return;
    }
    emEnvio.current = false;
    setEnviando(false);
    if (r.tipo === "sessao") return expirarSessao(MSG.sessao);
    const porCampo: ErrosTipologia = {};
    for (const x of r.erros) {
      const c = x.campo as CampoTipologia;
      if (["nome", "folhas", "linhaAluminioId", "trespasseCm", "descontoAlturaCm"].includes(c) && !porCampo[c]) {
        porCampo[c] = x.mensagem;
      }
    }
    if (Object.keys(porCampo).length > 0) setErros(porCampo);
    else setGeral(textoDaFalha(r));
  }

  const erro = (c: CampoTipologia) =>
    erros[c] && (
      <p className="campo-erro" id={`${id}-${c}-erro`} role="alert">
        {erros[c]}
      </p>
    );
  const liga = (c: CampoTipologia) => ({
    "aria-invalid": erros[c] ? (true as const) : undefined,
    "aria-describedby": erros[c] ? `${id}-${c}-erro` : undefined,
  });

  return (
    <form className="card" onSubmit={salvar} noValidate aria-label="Nova tipologia">
      <h3>Nova tipologia</h3>
      <div className="previa-desenho" aria-label="Prévia do desenho">
        <DesenhoTipologia categoria={categoria} folhas={folhas} modelo={modelo} />
      </div>

      <div className="campo">
        <label htmlFor={`${id}-nome`}>Nome</label>
        <input
          id={`${id}-nome`}
          className="f"
          placeholder="Ex.: Janela veneziana 3 folhas"
          autoComplete="off"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          {...liga("nome")}
        />
        {erro("nome")}
      </div>

      <div className="grid2">
        <div className="campo">
          <label htmlFor={`${id}-categoria`}>Categoria</label>
          <select id={`${id}-categoria`} className="f" value={categoria} onChange={(e) => trocarCategoria(e.target.value as CategoriaTipologia)}>
            {CATEGORIAS.map((c) => (
              <option key={c} value={c}>
                {ROTULO_CATEGORIA[c]}
              </option>
            ))}
          </select>
        </div>
        <div className="campo">
          <label htmlFor={`${id}-folhas`}>Nº de folhas</label>
          <input
            id={`${id}-folhas`}
            className="f"
            inputMode="numeric"
            autoComplete="off"
            value={folhasTexto}
            onChange={(e) => mudarFolhas(e.target.value)}
            onBlur={() => setFolhasTexto(String(folhas))}
            {...liga("folhas")}
          />
          {erro("folhas")}
        </div>
      </div>

      <div className="grid2">
        <div className="campo">
          <label htmlFor={`${id}-modelo`}>Modelo do desenho</label>
          <select id={`${id}-modelo`} className="f" value={modelo} onChange={(e) => setModelo(e.target.value as ModeloTipologia)}>
            {MODELOS.map((m) => (
              <option key={m} value={m}>
                {ROTULO_MODELO[m]}
              </option>
            ))}
          </select>
        </div>
        {aluminio && !semLinha && (
          <div className="campo">
            <label htmlFor={`${id}-linha`}>Linha do perfil</label>
            <select id={`${id}-linha`} className="f" value={linha?.id ?? ""} onChange={(e) => trocarLinha(Number(e.target.value))} {...liga("linhaAluminioId")}>
              {ativas.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.nome}
                </option>
              ))}
            </select>
            {erro("linhaAluminioId")}
          </div>
        )}
      </div>

      {semLinha && (
        <div className="aviso" role="status">
          {MSG_TIPOLOGIAS.cadastreLinha}{" "}
          <Link href="/sistema/linhas-aluminio" className="lnk">
            Configurar linhas
          </Link>
        </div>
      )}

      {aluminio && !semLinha && (
        <>
          <h3 className="sub-titulo">Descontos e folgas</h3>
          <div className="grid2">
            <div className="campo">
              <label htmlFor={`${id}-tresp`}>Trespasse entre folhas (cm)</label>
              <input
                id={`${id}-tresp`}
                className="f"
                inputMode="decimal"
                autoComplete="off"
                value={trespasse}
                onChange={(e) => setTrespasseEditado(limitarEntradaDecimal(e.target.value, 1))}
                {...liga("trespasseCm")}
              />
              {erro("trespasseCm")}
            </div>
            <div className="campo">
              <label htmlFor={`${id}-desc`}>Desconto na altura da folha (cm)</label>
              <input
                id={`${id}-desc`}
                className="f"
                inputMode="decimal"
                autoComplete="off"
                value={desconto}
                onChange={(e) => setDescontoEditado(limitarEntradaDecimal(e.target.value, 1))}
                {...liga("descontoAlturaCm")}
              />
              {erro("descontoAlturaCm")}
            </div>
          </div>
          <label className="chk interruptor">
            <input type="checkbox" checked={meia} onChange={(e) => setMeia(e.target.checked)} />
            Marco com meia esquadria (corte 45°)
          </label>
          {previaValida ? (
            <PreviaListaCorte
              folhas={folhas}
              trespasseCm={t.valor}
              descontoAlturaCm={d.valor}
              meiaEsquadria={meia}
            />
          ) : (
            <p className="sub">Corrija o trespasse e o desconto para ver a prévia da lista de corte.</p>
          )}
        </>
      )}

      {geral && (
        <div className="erro" role="alert">
          {geral}
        </div>
      )}
      <div className="form-acoes">
        <button type="button" className="btn ghost" onClick={onCancelar}>
          Cancelar
        </button>
        <button type="submit" className="btn" disabled={enviando || semLinha}>
          {enviando ? "Salvando…" : "Salvar tipologia"}
        </button>
      </div>
    </form>
  );
}
