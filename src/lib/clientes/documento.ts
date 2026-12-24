/**
 * CPF e CNPJ (numérico e alfanumérico da Receita, IN RFB 2.229/2024), HU-30 FR-002.
 * Mesma regra e mesmos vetores da API (`DocumentoFiscal`). Pontuação é ignorada e letras viram maiúsculas.
 */
export type TipoDocumento = "CPF" | "CNPJ";

export const MSG_DOCUMENTO = "CPF ou CNPJ inválido.";

/** Tira ponto, hífen, barra e espaço e passa para maiúsculas. Não valida. */
export function normalizarDocumento(texto: string): string {
  return texto.replace(/[.\-/\s]/g, "").toUpperCase();
}

function valor(c: string): number {
  return c.charCodeAt(0) - 48;
}

function digito(base: string, pesos: number[]): number {
  let soma = 0;
  for (let i = 0; i < pesos.length; i++) soma += valor(base[i]) * pesos[i];
  const r = soma % 11;
  return r < 2 ? 0 : 11 - r;
}

const PESOS_CNPJ_1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
const PESOS_CNPJ_2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

function cpfValido(d: string): boolean {
  if (!/^\d{11}$/.test(d) || /^(\d)\1{10}$/.test(d)) return false;
  const p1 = digito(d, [10, 9, 8, 7, 6, 5, 4, 3, 2]);
  const p2 = digito(d, [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
  return p1 === valor(d[9]) && p2 === valor(d[10]);
}

function cnpjValido(d: string): boolean {
  if (!/^[0-9A-Z]{12}[0-9]{2}$/.test(d) || /^(.)\1{13}$/.test(d)) return false;
  const p1 = digito(d, PESOS_CNPJ_1);
  const p2 = digito(d, PESOS_CNPJ_2);
  return p1 === valor(d[12]) && p2 === valor(d[13]);
}

/** Tipo do documento se for válido, ou nulo. Aceita pontuação e minúsculas. */
export function tipoDoDocumento(texto: string): TipoDocumento | null {
  const d = normalizarDocumento(texto);
  if (d.length === 11) return cpfValido(d) ? "CPF" : null;
  if (d.length === 14) return cnpjValido(d) ? "CNPJ" : null;
  return null;
}

export function documentoValido(texto: string): boolean {
  return tipoDoDocumento(texto) !== null;
}

/** Documento sem pontuação para enviar à API, ou nulo se o campo está vazio. */
export function documentoParaEnvio(texto: string): string | null {
  const d = normalizarDocumento(texto);
  return d === "" ? null : d;
}

/** Máscara de exibição: CPF 000.000.000-00 e CNPJ 00.000.000/0000-00. Outros tamanhos ficam como estão. */
export function formatarDocumento(texto: string): string {
  const d = normalizarDocumento(texto);
  if (d.length === 11) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
  if (d.length === 14) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
  return d;
}

/** CPF mascarado para telas que não precisam do número completo: ***.***.***-25. O CNPJ mantém a filial e o dígito. */
export function mascararDocumento(texto: string): string {
  const d = normalizarDocumento(texto);
  if (d.length === 11) return `***.***.${d.slice(6, 9)}-${d.slice(9)}`;
  if (d.length === 14) return `**.***.***/${d.slice(8, 12)}-${d.slice(12)}`;
  return "";
}
