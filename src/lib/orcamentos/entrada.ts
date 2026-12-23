import { lerDecimal } from "@/lib/decimal";

export const MSG_ORC = {
  cliente: "Escolha o cliente.",
  descricao: "Informe a descrição da obra.",
  descricaoLonga: "A descrição deve ter no máximo 200 caracteres.",
  percentual: "Informe a instalação de 0 a 100%.",
  validade: "Informe a validade de 1 a 90 dias.",
  materialInativo: "Material inativo. Escolha outro tipo de vidro.",
  clienteInativo: "Cliente inativo",
  semNumero: "Sem número",
  aguardando: "Aguardando sincronização",
  somenteLeitura: "Orçamento enviado não pode ser alterado.",
  conflito: "O orçamento foi alterado em outro aparelho. Suas alterações foram mantidas.",
  semConexao: "Sem conexão. O orçamento fica guardado neste aparelho e será enviado quando a conexão voltar.",
  semClientes: "Sem lista de clientes salva neste aparelho. Conecte-se uma vez para carregar.",
  falhaClientes: "Não foi possível carregar os clientes. Tente de novo.",
  nenhumCliente: "Nenhum cliente ativo. Cadastre em Clientes.",
  naoEncontrado: "Orçamento não encontrado neste aparelho.",
  erro: "Não foi possível concluir agora. Tente novamente.",
} as const;

export type Leitura<T> = { ok: true; valor: T } | { ok: false; mensagem: string };

/** Percentual de instalação de 0 a 100 com até 2 casas (vírgula ou ponto). Devolve "15.00". */
export function lerPercentual(texto: string): Leitura<string> {
  const r = lerDecimal(texto, { casas: 2, pontoDecimal: true });
  if (!r.ok) return { ok: false, mensagem: MSG_ORC.percentual };
  const [inteiro] = r.valor.split(".");
  if (Number(inteiro) > 100 || (Number(inteiro) === 100 && r.valor !== "100.00")) {
    return { ok: false, mensagem: MSG_ORC.percentual };
  }
  return { ok: true, valor: r.valor };
}

/** Validade em dias, inteiro de 1 a 90. */
export function lerValidade(texto: string): Leitura<number> {
  const t = texto.trim();
  if (!/^\d{1,3}$/.test(t)) return { ok: false, mensagem: MSG_ORC.validade };
  const v = Number(t);
  return v >= 1 && v <= 90 ? { ok: true, valor: v } : { ok: false, mensagem: MSG_ORC.validade };
}

/** 148 vira "#0148": no mínimo 4 dígitos. */
export function numeroFormatado(numero: number): string {
  return `#${String(numero).padStart(4, "0")}`;
}
