"use client";
import { useEffect, useId, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { telefoneValido } from "@/lib/clientes/telefone";
import {
  buscarFornecedor,
  CATEGORIAS_FORNECEDOR,
  criarFornecedor,
  editarFornecedor,
  MSG_FORNECEDORES,
  type CategoriaFornecedor,
  type Fornecedor,
} from "@/lib/fornecedores/api";
import { formatarContato, mascararTelefone, somenteDigitos } from "@/lib/fornecedores/formatar";
import { textoDaFalha } from "@/lib/recurso";

type Campo = "nome" | "contato" | "telefone" | "whatsapp" | "categorias" | "descricao" | "prazoMedioDias";
type Erros = Partial<Record<Campo, string>>;
type Dados = {
  nome: string;
  telefone: string;
  whatsapp: string;
  categorias: CategoriaFornecedor[];
  descricao: string;
  prazo: string;
};

function iniciais(f?: Fornecedor): Dados {
  return {
    nome: f?.nome ?? "",
    telefone: formatarContato(f?.telefone),
    whatsapp: formatarContato(f?.whatsapp),
    categorias: f?.categorias ?? [],
    descricao: f?.descricao ?? "",
    prazo: f ? String(f.prazoMedioDias) : "",
  };
}

/** Valida no aparelho com as mesmas mensagens da API (que valida de novo). */
export function validarFornecedor(f: Dados): Erros {
  const e: Erros = {};
  if (f.nome.trim() === "") e.nome = MSG_FORNECEDORES.nomeObrigatorio;
  else if (f.nome.trim().length > 120) e.nome = MSG_FORNECEDORES.nomeLongo;
  if (!telefoneValido(f.telefone)) e.telefone = MSG_FORNECEDORES.telefone;
  if (!telefoneValido(f.whatsapp)) e.whatsapp = MSG_FORNECEDORES.whatsapp;
  if (somenteDigitos(f.telefone) === "" && somenteDigitos(f.whatsapp) === "") e.contato = MSG_FORNECEDORES.contato;
  if (f.categorias.length === 0) e.categorias = MSG_FORNECEDORES.categoria;
  if (f.descricao.trim().length > 200) e.descricao = MSG_FORNECEDORES.descricaoLonga;
  const prazo = f.prazo.trim();
  if (!/^\d{1,3}$/.test(prazo) || Number(prazo) > 365) e.prazoMedioDias = MSG_FORNECEDORES.prazo;
  return e;
}

const CAMPOS: Campo[] = ["nome", "contato", "telefone", "whatsapp", "categorias", "descricao", "prazoMedioDias"];

/** Formulário de fornecedor: cadastro (sem `fornecedor`) ou edição. */
export default function FornecedorForm({
  fornecedor,
  onSalvo,
  onCancelar,
}: {
  fornecedor?: Fornecedor;
  onSalvo: (f: Fornecedor, mensagem: string) => void;
  onCancelar: () => void;
}) {
  const id = useId();
  const [f, setF] = useState<Dados>(() => iniciais(fornecedor));
  const [erros, setErros] = useState<Erros>({});
  const [geral, setGeral] = useState("");
  const [enviando, setEnviando] = useState(false);
  const emEnvio = useRef(false);
  // A lista traz só contato mascarado: na edição, o telefone completo vem do detalhe antes de liberar o salvamento (HU-32, FR-007).
  const [carregando, setCarregando] = useState(() => !!fornecedor && fornecedor.telefone === undefined);
  const [falhaCarga, setFalhaCarga] = useState("");

  useEffect(() => {
    if (!fornecedor || fornecedor.telefone !== undefined) return;
    let vivo = true;
    if (!navigator.onLine) {
      void Promise.resolve().then(() => vivo && setCarregando(false));
      return () => {
        vivo = false;
      };
    }
    void buscarFornecedor(fornecedor.id).then((r) => {
      if (!vivo) return;
      if (r.ok && r.dados) {
        const d = r.dados;
        setF((a) => ({ ...a, telefone: formatarContato(d.telefone), whatsapp: formatarContato(d.whatsapp) }));
      } else if (!r.ok && r.tipo === "sessao") {
        expirarSessao(MSG.sessao);
      } else if (!r.ok) {
        setFalhaCarga(r.mensagem);
        return;
      }
      setCarregando(false);
    });
    return () => {
      vivo = false;
    };
    // Só recarrega se mudar o fornecedor, não a cada atualização da lista.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fornecedor?.id]);

  function alternarCategoria(c: CategoriaFornecedor) {
    setF((a) => ({
      ...a,
      categorias: a.categorias.includes(c) ? a.categorias.filter((x) => x !== c) : [...a.categorias, c],
    }));
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (emEnvio.current || carregando) return;
    setGeral("");
    const invalidos = validarFornecedor(f);
    setErros(invalidos);
    if (Object.keys(invalidos).length > 0) return;
    if (!navigator.onLine) {
      setGeral(MSG_FORNECEDORES.semConexao);
      return;
    }
    const dados = {
      nome: f.nome.trim(),
      telefone: somenteDigitos(f.telefone),
      whatsapp: somenteDigitos(f.whatsapp),
      categorias: f.categorias,
      descricao: f.descricao.trim(),
      prazoMedioDias: Number(f.prazo.trim()),
    };
    emEnvio.current = true;
    setEnviando(true);
    const r = fornecedor ? await editarFornecedor(fornecedor.id, dados) : await criarFornecedor(dados);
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
      if (CAMPOS.includes(c) && !porCampo[c]) porCampo[c] = x.mensagem;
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

  return (
    <form className="card" onSubmit={salvar} noValidate aria-label={fornecedor ? "Editar fornecedor" : "Novo fornecedor"}>
      <h3>{fornecedor ? "Editar fornecedor" : "Novo fornecedor"}</h3>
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
        <label htmlFor={`${id}-telefone`}>Telefone</label>
        <input
          id={`${id}-telefone`}
          className="f"
          inputMode="tel"
          autoComplete="off"
          placeholder="(31) 3333-4444"
          maxLength={15}
          value={f.telefone}
          onChange={(e) => setF({ ...f, telefone: mascararTelefone(e.target.value) })}
          {...liga("telefone")}
        />
        {erro("telefone")}
      </div>
      <div className="campo">
        <label htmlFor={`${id}-whatsapp`}>WhatsApp</label>
        <input
          id={`${id}-whatsapp`}
          className="f"
          inputMode="tel"
          autoComplete="off"
          placeholder="(31) 90000-0000"
          maxLength={15}
          value={f.whatsapp}
          onChange={(e) => setF({ ...f, whatsapp: mascararTelefone(e.target.value) })}
          {...liga("whatsapp")}
        />
        {erro("whatsapp")}
        {erro("contato")}
      </div>
      <fieldset className="campo grupo-check" aria-describedby={erros.categorias ? `${id}-categorias-erro` : undefined}>
        <legend>O que fornece</legend>
        {CATEGORIAS_FORNECEDOR.map((c) => (
          <label key={c.valor} className="campo-check">
            <input
              type="checkbox"
              checked={f.categorias.includes(c.valor)}
              onChange={() => alternarCategoria(c.valor)}
            />
            {c.rotulo}
          </label>
        ))}
        {erro("categorias")}
      </fieldset>
      <div className="campo">
        <label htmlFor={`${id}-descricao`}>Descrição (opcional)</label>
        <input
          id={`${id}-descricao`}
          className="f"
          maxLength={200}
          autoComplete="off"
          value={f.descricao}
          onChange={(e) => setF({ ...f, descricao: e.target.value })}
          {...liga("descricao")}
        />
        {erro("descricao")}
      </div>
      <div className="campo">
        <label htmlFor={`${id}-prazo`}>Prazo médio (dias)</label>
        <input
          id={`${id}-prazo`}
          className="f"
          inputMode="numeric"
          autoComplete="off"
          maxLength={3}
          value={f.prazo}
          onChange={(e) => setF({ ...f, prazo: e.target.value.replace(/\D/g, "") })}
          {...liga("prazoMedioDias")}
        />
        {erro("prazoMedioDias")}
      </div>
      {carregando && !falhaCarga && (
        <p className="vazio" role="status">
          Carregando dados do fornecedor…
        </p>
      )}
      {falhaCarga && (
        <div className="erro" role="alert">
          {falhaCarga}
        </div>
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
        <button type="submit" className="btn" disabled={enviando || carregando}>
          {enviando ? "Salvando…" : "Salvar"}
        </button>
      </div>
    </form>
  );
}
