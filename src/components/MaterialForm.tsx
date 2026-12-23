"use client";
import { useId, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { parsePreco, precoParaCampo } from "@/lib/dinheiro";
import {
  CATEGORIAS,
  criarMaterial,
  editarMaterial,
  MSG_MATERIAIS,
  ROTULO_UNIDADE,
  unidadesDa,
  type Categoria,
  type Material,
  type Unidade,
} from "@/lib/materiais/api";
import { textoDaFalha } from "@/lib/recurso";
import FornecedorSelect from "./fornecedores/FornecedorSelect";

type Campo = "nome" | "categoria" | "unidade" | "preco" | "espessuraMm";
type Erros = Partial<Record<Campo, string>>;
type Dados = {
  nome: string;
  categoria: Categoria | "";
  unidade: Unidade | "";
  preco: string;
  espessura: string;
  temperado: boolean;
  fornecedorId?: number | null;
};

function iniciais(m?: Material): Dados {
  return {
    nome: m?.nome ?? "",
    categoria: m?.categoria ?? "",
    unidade: m?.unidade ?? "",
    preco: m ? precoParaCampo(m.preco) : "",
    espessura: m?.espessuraMm ? String(m.espessuraMm) : "",
    temperado: m?.temperado ?? false,
    fornecedorId: m?.fornecedorId ?? null,
  };
}

/** Valida no aparelho com as mesmas mensagens da API (que valida de novo). */
export function validarMaterial(f: Dados): Erros {
  const e: Erros = {};
  if (f.nome.trim() === "") e.nome = MSG_MATERIAIS.nomeObrigatorio;
  else if (f.nome.trim().length > 120) e.nome = MSG_MATERIAIS.nomeLongo;
  if (f.categoria === "") e.categoria = MSG_MATERIAIS.categoria;
  if (f.unidade === "") e.unidade = MSG_MATERIAIS.unidade;
  else if (f.categoria !== "" && !unidadesDa(f.categoria).includes(f.unidade)) {
    e.unidade = MSG_MATERIAIS.unidadeIncompativel;
  }
  const p = parsePreco(f.preco);
  if (!p.ok) e.preco = p.mensagem;
  if (f.categoria === "VIDRO" && f.espessura.trim() !== "") {
    const n = /^\d{1,3}$/.test(f.espessura.trim()) ? Number(f.espessura.trim()) : 0;
    if (n < 2 || n > 30) e.espessuraMm = MSG_MATERIAIS.espessura;
  }
  return e;
}

/** Formulário de material: cadastro (sem `material`) ou edição. */
export default function MaterialForm({
  material,
  onSalvo,
  onCancelar,
}: {
  material?: Material;
  onSalvo: (m: Material, mensagem: string) => void;
  onCancelar: () => void;
}) {
  const id = useId();
  const [f, setF] = useState<Dados>(() => iniciais(material));
  const [erros, setErros] = useState<Erros>({});
  const [geral, setGeral] = useState("");
  const [enviando, setEnviando] = useState(false);
  const emEnvio = useRef(false);
  const travado = !!material?.emUso;

  function mudarCategoria(valor: string) {
    const categoria = valor as Categoria | "";
    setF((a) => {
      if (categoria === "") return { ...a, categoria, unidade: "" };
      const validas = unidadesDa(categoria);
      // Vidro só tem m²; ao sair de vidro a unidade antiga deixa de valer.
      const unidade = validas.length === 1 ? validas[0] : validas.includes(a.unidade as Unidade) ? a.unidade : "";
      return { ...a, categoria, unidade };
    });
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (emEnvio.current) return;
    setGeral("");
    const invalidos = validarMaterial(f);
    setErros(invalidos);
    if (Object.keys(invalidos).length > 0) return;
    if (!navigator.onLine) {
      setGeral(MSG_MATERIAIS.semConexao);
      return;
    }
    const p = parsePreco(f.preco);
    if (!p.ok || f.categoria === "" || f.unidade === "") return;
    const vidro =
      f.categoria === "VIDRO"
        ? { espessuraMm: f.espessura.trim() === "" ? null : Number(f.espessura.trim()), temperado: f.temperado }
        : {};
    // Só envia o fornecedor quando há escolha ou um vínculo a desfazer (nulo).
    const forn =
      f.fornecedorId != null
        ? { fornecedorId: f.fornecedorId }
        : material?.fornecedorId
          ? { fornecedorId: null }
          : {};
    const dados = { nome: f.nome, categoria: f.categoria, unidade: f.unidade, preco: p.valor, ...vidro, ...forn };
    emEnvio.current = true;
    setEnviando(true);
    const r = material ? await editarMaterial(material.id, dados) : await criarMaterial(dados);
    if (r.ok) {
      onSalvo(r.dados, r.mensagem);
      return;
    }
    emEnvio.current = false;
    setEnviando(false);
    if (r.tipo === "sessao") return expirarSessao(MSG.sessao);
    const porCampo: Erros = {};
    for (const x of r.erros) {
      const c = x.campo as Campo;
      if (["nome", "categoria", "unidade", "preco", "espessuraMm"].includes(c) && !porCampo[c]) porCampo[c] = x.mensagem;
    }
    if (Object.keys(porCampo).length > 0) setErros(porCampo);
    else setGeral(textoDaFalha(r));
  }

  const erro = (c: Campo) =>
    erros[c] && (
      <p className="campo-erro" id={`${id}-${c}-erro`} role="alert">
        {erros[c]}
      </p>
    );
  const liga = (c: Campo) => ({
    "aria-invalid": erros[c] ? (true as const) : undefined,
    "aria-describedby": erros[c] ? `${id}-${c}-erro` : undefined,
  });

  const unidades = f.categoria === "" ? [] : unidadesDa(f.categoria);

  return (
    <form
      className="card"
      onSubmit={salvar}
      noValidate
      aria-label={material ? "Editar material" : "Novo material"}
    >
      <h3>{material ? "Editar material" : "Novo material"}</h3>
      <div className="campo">
        <label htmlFor={`${id}-nome`}>Nome</label>
        <input
          id={`${id}-nome`}
          className="f"
          maxLength={120}
          autoComplete="off"
          value={f.nome}
          onChange={(e) => setF({ ...f, nome: e.target.value })}
          {...liga("nome")}
        />
        {erro("nome")}
      </div>
      <div className="campo">
        <label htmlFor={`${id}-categoria`}>Categoria</label>
        <select
          id={`${id}-categoria`}
          className="f"
          value={f.categoria}
          disabled={travado}
          onChange={(e) => mudarCategoria(e.target.value)}
          {...liga("categoria")}
        >
          <option value="">Escolha</option>
          {CATEGORIAS.map((c) => (
            <option key={c.valor} value={c.valor}>
              {c.rotulo}
            </option>
          ))}
        </select>
        {erro("categoria")}
      </div>
      <div className="campo">
        <label htmlFor={`${id}-unidade`}>Unidade</label>
        <select
          id={`${id}-unidade`}
          className="f"
          value={f.unidade}
          disabled={travado || f.categoria === ""}
          onChange={(e) => setF({ ...f, unidade: e.target.value as Unidade | "" })}
          {...liga("unidade")}
        >
          <option value="">Escolha</option>
          {unidades.map((u) => (
            <option key={u} value={u}>
              {ROTULO_UNIDADE[u]}
            </option>
          ))}
        </select>
        {erro("unidade")}
      </div>
      {travado && <p className="sub">{MSG_MATERIAIS.emUsoEdicao}</p>}
      <div className="campo">
        <label htmlFor={`${id}-preco`}>Preço (R$)</label>
        <input
          id={`${id}-preco`}
          className="f"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0,00"
          maxLength={14}
          value={f.preco}
          onChange={(e) => setF({ ...f, preco: e.target.value })}
          {...liga("preco")}
        />
        {erro("preco")}
      </div>
      {f.categoria === "VIDRO" && (
        <>
          <div className="campo">
            <label htmlFor={`${id}-espessura`}>Espessura (mm)</label>
            <input
              id={`${id}-espessura`}
              className="f"
              inputMode="numeric"
              autoComplete="off"
              maxLength={2}
              value={f.espessura}
              onChange={(e) => setF({ ...f, espessura: e.target.value.replace(/\D/g, "") })}
              {...liga("espessuraMm")}
            />
            {erro("espessuraMm")}
          </div>
          <label className="campo-check">
            <input type="checkbox" checked={f.temperado} onChange={(e) => setF({ ...f, temperado: e.target.checked })} />
            Temperado
          </label>
        </>
      )}
      <FornecedorSelect
        valor={f.fornecedorId ?? null}
        atual={
          material?.fornecedorId && material.fornecedorNome
            ? { id: material.fornecedorId, nome: material.fornecedorNome, ativo: material.fornecedorAtivo !== false }
            : null
        }
        onChange={(fornecedorId) => setF({ ...f, fornecedorId })}
      />
      {geral && (
        <div className="erro" role="alert">
          {geral}
        </div>
      )}
      <div className="form-acoes">
        <button type="button" className="btn ghost" onClick={onCancelar}>
          Cancelar
        </button>
        <button type="submit" className="btn" disabled={enviando}>
          {enviando ? "Salvando…" : "Salvar"}
        </button>
      </div>
    </form>
  );
}

