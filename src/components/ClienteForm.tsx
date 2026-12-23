"use client";
import { useId, useRef, useState } from "react";
import { MSG } from "@/lib/auth/api";
import { emailValido } from "@/lib/auth/email";
import { expirarSessao } from "@/lib/auth/sessao";
import {
  criarCliente,
  editarCliente,
  MSG_CLIENTES,
  type Cliente,
  type ClienteForm as Dados,
} from "@/lib/clientes/api";
import { formatarTelefone, mascararTelefone, telefoneValido } from "@/lib/clientes/telefone";
import { cadastrarClienteOffline } from "@/lib/offline/clientes";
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
  return e;
}

/** Formulário de cliente: cadastro (sem `cliente`) ou edição. Só o nome é obrigatório. */
export default function ClienteForm({
  cliente,
  onSalvo,
  onCancelar,
}: {
  cliente?: Cliente;
  onSalvo: (c: Cliente, mensagem: string) => void;
  onCancelar: () => void;
}) {
  const id = useId();
  const [f, setF] = useState<Dados>(() => dadosIniciais(cliente));
  const [erros, setErros] = useState<Erros>({});
  const [geral, setGeral] = useState("");
  const [enviando, setEnviando] = useState(false);
  const emEnvio = useRef(false);

  function mudar(campo: Campo, valor: string) {
    setF((a) => ({ ...a, [campo]: valor }));
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (emEnvio.current) return;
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
          mudar(nome, nome === "telefone" ? mascararTelefone(ev.target.value) : ev.target.value)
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
      {campo("endereco", "Endereço", { autoComplete: "off" }, 200)}
      {campo("cidade", "Cidade", { autoComplete: "off" }, 80)}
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
