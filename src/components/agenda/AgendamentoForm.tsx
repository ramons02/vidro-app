"use client";
import { useEffect, useId, useRef, useState } from "react";
import { atualizarAgendamento, criarAgendamento } from "@/lib/agenda/api";
import { horaValida } from "@/lib/agenda/rotulos";
import { MSG_AGENDA, type Agendamento, type TipoAgendamento } from "@/lib/agenda/tipos";
import { MSG } from "@/lib/auth/api";
import { expirarSessao } from "@/lib/auth/sessao";
import { listarClientes, type Cliente } from "@/lib/clientes/api";
import { normalizarBusca } from "@/lib/clientes/normalizarBusca";
import { hojeSaoPaulo } from "@/lib/financeiro/formato";
import { listarOrcamentos } from "@/lib/orcamentos/api";
import type { StatusOrcamento } from "@/lib/orcamentos/tipos";
import { textoDaFalha } from "@/lib/recurso";

type Campo = "tipo" | "clienteId" | "orcamentoId" | "data" | "hora" | "endereco" | "observacao";
type Erros = Partial<Record<Campo, string>>;
export type DadosAgendamento = {
  tipo: TipoAgendamento | "";
  cliente: string;
  data: string;
  hora: string;
  endereco: string;
  observacao: string;
  orcamento: string;
};

type OpcaoOrcamento = { id: number; numero: string; descricao: string; status: StatusOrcamento };

const CAMPOS: Campo[] = ["tipo", "clienteId", "orcamentoId", "data", "hora", "endereco", "observacao"];
const LIMITE_TEXTO = 200;

/** Valida no aparelho com as mesmas regras da API (que valida de novo). `dataOriginal` é a data do compromisso em edição. */
export function validarAgendamento(f: DadosAgendamento, hoje: string, dataOriginal: string | null): Erros {
  const e: Erros = {};
  if (f.tipo === "") e.tipo = MSG_AGENDA.tipo;
  if (f.cliente === "") e.clienteId = MSG_AGENDA.cliente;
  if (f.data === "") e.data = MSG_AGENDA.data;
  else if (f.data < hoje && f.data !== dataOriginal) e.data = MSG_AGENDA.dataPassada;
  if (!horaValida(f.hora)) e.hora = MSG_AGENDA.hora;
  if (f.endereco.trim() === "") e.endereco = MSG_AGENDA.endereco;
  else if (f.endereco.trim().length > LIMITE_TEXTO) e.endereco = MSG_AGENDA.enderecoLongo;
  if (f.observacao.trim().length > LIMITE_TEXTO) e.observacao = MSG_AGENDA.observacaoLonga;
  return e;
}

function iniciais(a: Agendamento | undefined): DadosAgendamento {
  return {
    tipo: a?.tipo ?? "MEDICAO",
    cliente: a ? String(a.cliente.id) : "",
    data: a?.data ?? "",
    hora: a?.hora.slice(0, 5) ?? "",
    endereco: a?.endereco ?? "",
    observacao: a?.observacao ?? "",
    orcamento: a?.orcamento ? String(a.orcamento.id) : "",
  };
}

function enderecoDoCadastro(c: Cliente): string {
  return [c.endereco, c.cidade]
    .map((t) => (t ?? "").trim())
    .filter(Boolean)
    .join(", ")
    .slice(0, LIMITE_TEXTO);
}

/** Formulário de compromisso: novo (sem `agendamento`) ou edição. Exige conexão e mantém o digitado se falhar. */
export default function AgendamentoForm({
  agendamento,
  hoje = hojeSaoPaulo(),
  onSalvo,
  onCancelar,
}: {
  agendamento?: Agendamento;
  hoje?: string;
  onSalvo: (a: Agendamento, mensagem: string, avisos: string[]) => void;
  onCancelar: () => void;
}) {
  const id = useId();
  const [f, setF] = useState<DadosAgendamento>(() => iniciais(agendamento));
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [busca, setBusca] = useState("");
  const [orcamentos, setOrcamentos] = useState<OpcaoOrcamento[]>([]);
  const [erros, setErros] = useState<Erros>({});
  const [geral, setGeral] = useState("");
  const [enviando, setEnviando] = useState(false);
  const emEnvio = useRef(false);

  useEffect(() => {
    let vivo = true;
    void (async () => {
      if (!navigator.onLine) return;
      const r = await listarClientes();
      if (!vivo) return;
      if (r.ok) setClientes(r.dados);
      else if (r.tipo === "sessao") expirarSessao(MSG.sessao);
    })();
    return () => {
      vivo = false;
    };
  }, []);

  const clienteEscolhido = clientes.find((c) => String(c.id) === f.cliente);
  const nomeCliente = clienteEscolhido?.nome ?? (agendamento && String(agendamento.cliente.id) === f.cliente ? agendamento.cliente.nome : "");

  useEffect(() => {
    let vivo = true;
    void (async () => {
      if (!nomeCliente || !navigator.onLine) return vivo && setOrcamentos([]);
      const r = await listarOrcamentos({ status: "TODOS", busca: nomeCliente, pagina: 0, tamanho: 50 });
      if (!vivo) return;
      if (!r.ok) return setOrcamentos([]);
      setOrcamentos(
        r.dados.itens
          .filter((o) => o.id !== null && o.clienteNome === nomeCliente)
          .map((o) => ({ id: o.id as number, numero: o.numeroFormatado ?? "", descricao: o.descricao, status: o.status })),
      );
    })();
    return () => {
      vivo = false;
    };
  }, [nomeCliente]);

  const termo = normalizarBusca(busca);
  const opcoesCliente = clientes.filter(
    (c) => (c.ativo || String(c.id) === f.cliente) && (termo === "" || normalizarBusca(c.nome).includes(termo) || String(c.id) === f.cliente),
  );
  const semAtual = f.cliente !== "" && !clientes.some((c) => String(c.id) === f.cliente) && agendamento;

  // Instalação só liga a orçamento Aprovado; o orçamento já ligado fica visível mesmo que mude de situação (FR-013).
  const opcoesOrcamento = orcamentos.filter((o) => f.tipo !== "INSTALACAO" || o.status === "APROVADO" || String(o.id) === f.orcamento);
  const ligadoFora =
    f.orcamento !== "" && !opcoesOrcamento.some((o) => String(o.id) === f.orcamento) && agendamento?.orcamento
      ? agendamento.orcamento
      : null;

  function mudarCliente(valor: string) {
    const c = clientes.find((x) => String(x.id) === valor);
    setF((a) => ({ ...a, cliente: valor, orcamento: "", endereco: c ? enderecoDoCadastro(c) : a.endereco }));
  }

  function mudarTipo(tipo: TipoAgendamento) {
    setF((a) => {
      const ligado = orcamentos.find((o) => String(o.id) === a.orcamento);
      const limpar = tipo === "INSTALACAO" && ligado && ligado.status !== "APROVADO";
      return { ...a, tipo, orcamento: limpar ? "" : a.orcamento };
    });
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (emEnvio.current) return;
    setGeral("");
    const invalidos = validarAgendamento(f, hoje, agendamento?.data ?? null);
    setErros(invalidos);
    if (Object.keys(invalidos).length > 0) return;
    if (!navigator.onLine) {
      setGeral(MSG_AGENDA.semConexao);
      return;
    }
    const entrada = {
      tipo: f.tipo as TipoAgendamento,
      clienteId: Number(f.cliente),
      orcamentoId: f.orcamento === "" ? null : Number(f.orcamento),
      data: f.data,
      hora: f.hora,
      endereco: f.endereco.trim(),
      observacao: f.observacao.trim() === "" ? null : f.observacao.trim(),
    };
    emEnvio.current = true;
    setEnviando(true);
    const r = agendamento ? await atualizarAgendamento(agendamento.id, entrada) : await criarAgendamento(entrada);
    emEnvio.current = false;
    setEnviando(false);
    if (r.ok) return onSalvo(r.dados, r.mensagem, r.dados?.avisos ?? []);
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
  const titulo = agendamento ? "Editar compromisso" : "Novo compromisso";

  return (
    <form className="card" onSubmit={salvar} noValidate aria-label={titulo}>
      <h3>{titulo}</h3>
      <div className="campo">
        <label htmlFor={`${id}-tipo`}>Tipo</label>
        <select id={`${id}-tipo`} className="f" value={f.tipo} onChange={(e) => mudarTipo(e.target.value as TipoAgendamento)} {...liga("tipo")}>
          <option value="MEDICAO">Medição</option>
          <option value="INSTALACAO">Instalação</option>
        </select>
        {erro("tipo")}
      </div>
      <div className="campo">
        <label htmlFor={`${id}-busca`}>Buscar cliente</label>
        <input
          id={`${id}-busca`}
          className="f"
          type="search"
          autoComplete="off"
          placeholder="Nome do cliente"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
      </div>
      <div className="campo">
        <label htmlFor={`${id}-cliente`}>Cliente</label>
        <select id={`${id}-cliente`} className="f" value={f.cliente} onChange={(e) => mudarCliente(e.target.value)} {...liga("clienteId")}>
          <option value="">Escolha</option>
          {semAtual && agendamento && <option value={agendamento.cliente.id}>{agendamento.cliente.nome}</option>}
          {opcoesCliente.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </select>
        {erro("clienteId")}
      </div>
      <div className="grid2">
        <div className="campo">
          <label htmlFor={`${id}-data`}>Data</label>
          <input id={`${id}-data`} className="f" type="date" value={f.data} onChange={(e) => setF({ ...f, data: e.target.value })} {...liga("data")} />
          {erro("data")}
        </div>
        <div className="campo">
          <label htmlFor={`${id}-hora`}>Hora</label>
          <input id={`${id}-hora`} className="f" type="time" value={f.hora} onChange={(e) => setF({ ...f, hora: e.target.value })} {...liga("hora")} />
          {erro("hora")}
        </div>
      </div>
      <div className="campo">
        <label htmlFor={`${id}-endereco`}>Endereço</label>
        <input
          id={`${id}-endereco`}
          className="f"
          autoComplete="off"
          maxLength={LIMITE_TEXTO + 1}
          value={f.endereco}
          onChange={(e) => setF({ ...f, endereco: e.target.value })}
          {...liga("endereco")}
        />
        {erro("endereco")}
      </div>
      <div className="campo">
        <label htmlFor={`${id}-orcamento`}>Orçamento (opcional)</label>
        <select
          id={`${id}-orcamento`}
          className="f"
          value={f.orcamento}
          disabled={f.cliente === ""}
          onChange={(e) => setF({ ...f, orcamento: e.target.value })}
          {...liga("orcamentoId")}
        >
          <option value="">Sem orçamento</option>
          {ligadoFora && <option value={ligadoFora.id}>{ligadoFora.numero}</option>}
          {opcoesOrcamento.map((o) => (
            <option key={o.id} value={o.id}>
              {o.numero} {o.descricao}
            </option>
          ))}
        </select>
        {erro("orcamentoId")}
      </div>
      <div className="campo">
        <label htmlFor={`${id}-observacao`}>Observação (opcional)</label>
        <input
          id={`${id}-observacao`}
          className="f"
          autoComplete="off"
          maxLength={LIMITE_TEXTO + 1}
          value={f.observacao}
          onChange={(e) => setF({ ...f, observacao: e.target.value })}
          {...liga("observacao")}
        />
        {erro("observacao")}
      </div>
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
