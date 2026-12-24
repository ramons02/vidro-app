import { MSG } from "@/lib/auth/api";
import { obterToken } from "@/lib/auth/sessao";
import { executarRecurso, type Resultado } from "@/lib/recurso";
import {
  MSG_DOC,
  type Contrato,
  type ContratoEntrada,
  type Modelo,
  type ModeloEntrada,
  type Recibo,
  type ReciboEntrada,
  type ResumoRecibos,
} from "./tipos";

export type { Resultado };

const textos = { semConexao: MSG_DOC.semConexao, falhaGenerica: MSG_DOC.falha };

/** A API envia decimais como número JSON; daqui em diante só circulam como texto. */
function texto(v: unknown): string {
  if (typeof v === "string") return v;
  if (typeof v === "number") return String(v);
  return "0";
}

type Bruto<T, K extends keyof T> = Omit<T, K> & Record<K, unknown>;

function modelo(m: Bruto<Modelo, "entradaPercentual">): Modelo {
  return { ...m, entradaPercentual: texto(m.entradaPercentual) };
}

function contrato(c: Bruto<Contrato, "valorTotal" | "entradaPercentual" | "valorEntrada" | "valorRestante">): Contrato {
  return {
    ...c,
    valorTotal: texto(c.valorTotal),
    entradaPercentual: texto(c.entradaPercentual),
    valorEntrada: texto(c.valorEntrada),
    valorRestante: texto(c.valorRestante),
  };
}

function recibo(r: Bruto<Recibo, "valor">): Recibo {
  return { ...r, valor: texto(r.valor) };
}

function mapear<A, B>(r: Resultado<A>, f: (a: A) => B): Resultado<B> {
  return r.ok ? { ...r, dados: f(r.dados) } : r;
}

export async function buscarModelo(): Promise<Resultado<Modelo>> {
  const r = await executarRecurso<Bruto<Modelo, "entradaPercentual">>("/api/contratos", "/modelo", {}, textos);
  return mapear(r, modelo);
}

export async function salvarModelo(e: ModeloEntrada): Promise<Resultado<Modelo>> {
  const r = await executarRecurso<Bruto<Modelo, "entradaPercentual">>("/api/contratos", "/modelo", { method: "PUT", body: JSON.stringify(e) }, textos);
  return mapear(r, modelo);
}

type ContratoBruto = Bruto<Contrato, "valorTotal" | "entradaPercentual" | "valorEntrada" | "valorRestante">;

export async function gerarContrato(e: ContratoEntrada): Promise<Resultado<Contrato>> {
  const r = await executarRecurso<ContratoBruto>("/api/contratos", "", { method: "POST", body: JSON.stringify(e) }, textos);
  return mapear(r, contrato);
}

/** Contrato vigente do orçamento; `dados` nulo quando ainda não há (404 da API). */
export async function buscarContrato(orcamentoId: number): Promise<Resultado<Contrato | null>> {
  const r = await executarRecurso<ContratoBruto>("/api/contratos", `/orcamento/${orcamentoId}`, {}, textos);
  if (!r.ok && r.tipo === "recusada" && r.mensagem === MSG_DOC.semContrato) return { ok: true, dados: null, mensagem: "" };
  return mapear(r, contrato);
}

type ResumoBruto = {
  recibos: Bruto<Recibo, "valor">[];
  valorTotal: unknown;
  somaRecibos: unknown;
  saldoSemRecibo: unknown;
  valorSugerido: unknown;
};

export async function buscarRecibos(orcamentoId: number): Promise<Resultado<ResumoRecibos>> {
  const r = await executarRecurso<ResumoBruto>("/api/recibos", `/orcamento/${orcamentoId}`, {}, textos);
  return mapear(r, (d) => ({
    recibos: d.recibos.map(recibo),
    valorTotal: texto(d.valorTotal),
    somaRecibos: texto(d.somaRecibos),
    saldoSemRecibo: texto(d.saldoSemRecibo),
    valorSugerido: texto(d.valorSugerido),
  }));
}

/** O valor vai como texto decimal ("1234.50"); a API o lê como BigDecimal. */
export async function gerarRecibo(e: ReciboEntrada): Promise<Resultado<Recibo>> {
  const r = await executarRecurso<Bruto<Recibo, "valor">>("/api/recibos", "", { method: "POST", body: JSON.stringify(e) }, textos);
  return mapear(r, recibo);
}

/** Cancela o recibo ativo ou reativa o cancelado. */
export function alternarRecibo(id: number): Promise<Resultado<null>> {
  return executarRecurso<null>("/api/recibos", `/${id}/toggle-status`, { method: "PATCH" }, textos);
}

export type ResultadoPdf = { ok: true; blob: Blob } | { ok: false; tipo: "sessao" | "falha"; mensagem: string };

/** Busca o PDF com o token de sessão no cabeçalho; o token nunca vai para o endereço e o arquivo não é guardado. */
async function baixar(caminho: string): Promise<ResultadoPdf> {
  const token = obterToken();
  if (!token) return { ok: false, tipo: "sessao", mensagem: MSG.sessao };
  try {
    const r = await fetch(caminho, {
      credentials: "same-origin",
      cache: "no-store",
      headers: { Accept: "application/pdf", Authorization: `Bearer ${token}` },
    });
    if (r.status === 401) return { ok: false, tipo: "sessao", mensagem: MSG.sessao };
    if (!r.ok) {
      let mensagem: string = MSG_DOC.pdf;
      try {
        const corpo = (await r.json()) as { mensagem?: string };
        if (r.status === 422 && corpo.mensagem) mensagem = corpo.mensagem;
      } catch {
        // Corpo sem JSON: fica a mensagem geral.
      }
      return { ok: false, tipo: "falha", mensagem };
    }
    return { ok: true, blob: await r.blob() };
  } catch {
    return { ok: false, tipo: "falha", mensagem: MSG_DOC.semConexao };
  }
}

export function baixarPdfContrato(id: number): Promise<ResultadoPdf> {
  return baixar(`/api/contratos/${Math.trunc(id)}/pdf`);
}

export function baixarPdfRecibo(id: number): Promise<ResultadoPdf> {
  return baixar(`/api/recibos/${Math.trunc(id)}/pdf`);
}
