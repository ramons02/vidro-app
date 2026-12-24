"use client";
import { useEffect, useId, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { emailValido } from "@/lib/auth/email";
import { expirarSessao } from "@/lib/auth/sessao";
import {
  buscarCliente,
  criarCliente,
  documentoDoCliente,
  editarCliente,
  MSG_CLIENTES,
  UFS,
  type Cliente,
  type ClienteForm as Dados,
} from "@/lib/clientes/api";
import { documentoValido, MSG_DOCUMENTO, normalizarDocumento } from "@/lib/clientes/documento";
import { formatarTelefone, mascararTelefone, telefoneValido } from "@/lib/clientes/telefone";
import { cadastrarClienteOffline, type ClienteLocal } from "@/lib/offline/clientes";
import { textoDaFalha } from "@/lib/recurso";

type Campo = keyof Dados;
type Erros = Partial<Record<Campo, string>>;

export const MSG_NOVO_OFFLINE = "Cliente salvo neste aparelho. Será enviado quando a conexão voltar.";

function dadosIniciais(c?: Cliente): Dados {
  return {
    nome: c?.nome ?? "",
    telefone: c?.telefone ? formatarTelefone(c.telefone) : "",
    email: c?.email ?? "",
    endereco: c?.endereco ?? "",
    cidade: c?.cidade ?? "",
    documento: "",
    numero: "",
    bairro: "",
    uf: "",
    cep: "",
  };
}

/** Valida no aparelho com as mesmas mensagens da API (que valida de novo). */
export function validarCliente(f: Dados): Erros {
  const e: Erros = {};
  if (f.nome.trim() === "") e.nome = MSG_CLIENTES.nomeObrigatorio;
  else if (f.nome.trim().length > 120) e.nome = MSG_CLIENTES.nomeLongo;
  if (!telefoneValido(f.telefone)) e.telefone = MSG_CLIENTES.telefone;
  if (f.email.trim() !== "" && !emailValido(f.email)) e.email = MSG_CLIENTES.email;
  if (f.endereco.trim().length > 200) e.endereco = MSG_CLIENTES.enderecoLongo;
  if (f.cidade.trim().length > 80) e.cidade = MSG_CLIENTES.cidadeLonga;
  if (f.documento.trim() !== "" && !documentoValido(f.documento)) e.documento = MSG_DOCUMENTO;
  if (f.numero.trim().length > 10) e.numero = MSG_CLIENTES.numeroLongo;
  if (f.bairro.trim().length > 80) e.bairro = MSG_CLIENTES.bairroLongo;
  if (f.uf !== "" && !(UFS as readonly string[]).includes(f.uf)) e.uf = MSG_CLIENTES.uf;
  if (f.cep.trim() !== "" && !/^\d{8}$/.test(f.cep.replace(/\D/g, ""))) e.cep = MSG_CLIENTES.cep;
  return e;
}

/** Formulário de cliente: cadastro (sem `cliente`) ou edição. Só o nome é obrigatório. */
export default function ClienteForm({
  cliente,
  onSalvo,
  onCancelar,
}: {
  cliente?: ClienteLocal;
  onSalvo: (c: Cliente, mensagem: string) => void;
  onCancelar: () => void;
}) {
  const id = useId();
  const [f, setF] = useState<Dados>(() => dadosIniciais(cliente));
  const [erros, setErros] = useState<Erros>({});
  const [geral, setGeral] = useState("");
  const [enviando, setEnviando] = useState(false);
  const emEnvio = useRef(false);
  // Na edição, documento e endereço completo vêm do detalhe; enquanto não chegam, salvar apagaria o que está gravado.
  const [carregando, setCarregando] = useState(() => !!cliente && !cliente.pendente);
  const [falhaCarga, setFalhaCarga] = useState("");

  useEffect(() => {
    if (!cliente || cliente.pendente) return;
    const idAlvo = cliente.id;
    let vivo = true;
    if (!navigator.onLine) {
      void Promise.resolve().then(() => vivo && setCarregando(false));
      return () => {
        vivo = false;
      };
    }
    void (async () => {
      const r = await buscarCliente(idAlvo);
      if (!vivo) return;
      if (!r.ok) {
        if (r.tipo === "sessao") {
          expirarSessao(MSG.sessao);
          setCarregando(false);
        } else setFalhaCarga(r.mensagem);
        return;
      }
      const d = r.dados;
      if (!d) return setCarregando(false);
      // A lista traz só dados mascarados: o formulário busca o documento completo, só na memória e só para editar (HU-32, FR-007).
      let documento = "";
      if (d.documentoMascarado || d.tipoDocumento) {
        const doc = await documentoDoCliente(idAlvo);
        if (!vivo) return;
        if (!doc.ok) {
          if (doc.tipo === "sessao") expirarSessao(MSG.sessao);
          else setFalhaCarga(doc.mensagem);
          return;
        }
        documento = doc.dados?.documento ?? "";
      }
      setF((a) => ({
        ...a,
        telefone: d.telefone ? formatarTelefone(d.telefone) : a.telefone,
        email: d.email ?? a.email,
        documento,
        numero: d.numero ?? "",
        bairro: d.bairro ?? "",
        uf: d.uf ?? "",
        cep: d.cep ?? "",
        endereco: d.endereco ?? "",
        cidade: d.cidade ?? "",
      }));
      setCarregando(false);
    })();
    return () => {
      vivo = false;
    };
    // Só recarrega se mudar o cliente, não a cada atualização da lista (senão apagaria o que foi digitado).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cliente?.id, cliente?.pendente]);

  function mudar(campo: Campo, valor: string) {
    setF((a) => ({ ...a, [campo]: valor }));
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (emEnvio.current || carregando) return;
    setGeral("");
    const invalidos = validarCliente(f);
    setErros(invalidos);
    if (Object.keys(invalidos).length > 0) return;
    if (!navigator.onLine) {
      if (cliente) return setGeral(MSG_CLIENTES.semConexao);
      // Cliente novo sem conexão: guarda no aparelho e entra na fila como CRIAR_CLIENTE (HU-22, FR-026).
      onSalvo(cadastrarClienteOffline(f), MSG_NOVO_OFFLINE);
      return;
    }
    emEnvio.current = true;
    setEnviando(true);
    const r = cliente ? await editarCliente(cliente.id, f) : await criarCliente(f);
    if (r.ok) {
      onSalvo(r.dados, r.mensagem);
      return;
    }
    emEnvio.current = false;
    setEnviando(false);
    if (r.tipo === "sessao") return expirarSessao(MSG.sessao);
    const porCampo: Erros = {};
    for (const x of r.erros) {
      if (x.campo in f && !porCampo[x.campo as Campo]) porCampo[x.campo as Campo] = x.mensagem;
    }
    if (Object.keys(porCampo).length > 0) setErros(porCampo);
    else setGeral(textoDaFalha(r));
  }

  const campo = (
    nome: Campo,
    rotulo: string,
    extra: React.InputHTMLAttributes<HTMLInputElement>,
    max: number,
  ) => (
    <div className="campo">
      <label htmlFor={`${id}-${nome}`}>{rotulo}</label>
      <input
        id={`${id}-${nome}`}
        className="f"
        maxLength={max}
        value={f[nome]}
        aria-invalid={erros[nome] ? true : undefined}
        aria-describedby={erros[nome] ? `${id}-${nome}-erro` : undefined}
        onChange={(ev) =>
          mudar(
            nome,
            nome === "telefone"
              ? mascararTelefone(ev.target.value)
              : nome === "documento"
                ? normalizarDocumento(ev.target.value)
                : nome === "cep"
                  ? ev.target.value.replace(/\D/g, "").slice(0, 8)
                  : ev.target.value,
          )
        }
        {...extra}
      />
      {erros[nome] && (
        <p className="campo-erro" id={`${id}-${nome}-erro`} role="alert">
          {erros[nome]}
        </p>
      )}
    </div>
  );

  return (
    <form
      className="card"
      onSubmit={salvar}
      noValidate
      aria-label={cliente ? "Editar cliente" : "Novo cliente"}
    >
      <h3>{cliente ? "Editar cliente" : "Novo cliente"}</h3>
      {campo("nome", "Nome", { autoComplete: "off" }, 120)}
      {campo("telefone", "Telefone", { inputMode: "tel", autoComplete: "off", placeholder: "(31) 98822-1010" }, 15)}
      {campo("email", "E-mail", { type: "email", inputMode: "email", autoComplete: "off" }, 254)}
      {campo("documento", "CPF ou CNPJ", { autoComplete: "off", autoCapitalize: "characters", placeholder: "Somente números ou letras" }, 18)}
      {campo("cep", "CEP", { inputMode: "numeric", autoComplete: "off", placeholder: "00000000" }, 8)}
      {campo("endereco", "Logradouro", { autoComplete: "off" }, 200)}
      <div className="grid2">
        {campo("numero", "Número", { autoComplete: "off" }, 10)}
        {campo("bairro", "Bairro", { autoComplete: "off" }, 80)}
      </div>
      <div className="grid2">
        {campo("cidade", "Cidade", { autoComplete: "off" }, 80)}
        <div className="campo">
          <label htmlFor={`${id}-uf`}>UF</label>
          <select
            id={`${id}-uf`}
            className="f"
            value={f.uf}
            aria-invalid={erros.uf ? true : undefined}
            onChange={(ev) => mudar("uf", ev.target.value)}
          >
            <option value="">Selecione</option>
            {UFS.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
          {erros.uf && (
            <p className="campo-erro" role="alert">
              {erros.uf}
            </p>
          )}
        </div>
      </div>
      {carregando && !falhaCarga && (
        <p className="vazio" role="status">
          Carregando dados do cliente…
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
