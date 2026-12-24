export function somenteDigitos(texto: string): string {
  return texto.replace(/\D/g, "");
}

/** Vazio é aceito (telefone é opcional); preenchido precisa ter 10 ou 11 dígitos com DDD. */
export function telefoneValido(entrada: string): boolean {
  const n = somenteDigitos(entrada).length;
  return n === 0 || n === 10 || n === 11;
}

/** (31) 98822-1010 ou (31) 8822-1010. Entradas fora do padrão voltam como vieram. */
export function formatarTelefone(telefone: string | null | undefined): string {
  const d = somenteDigitos(telefone ?? "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return telefone ?? "";
}

/** Máscara de digitação: aplica o formato conforme o usuário digita, limitado a 11 dígitos. */
export function mascararTelefone(entrada: string): string {
  const d = somenteDigitos(entrada).slice(0, 11);
  if (d.length <= 2) return d.length === 0 ? "" : `(${d}`;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

/** Endereço do WhatsApp do cliente, ou null sem telefone válido. */
export function linkWhatsapp(telefone: string | null | undefined): string | null {
  const d = somenteDigitos(telefone ?? "");
  return d.length === 10 || d.length === 11 ? `https://wa.me/55${d}` : null;
}

/** Telefone mascarado para listas, como a API faz: só o DDD e os quatro últimos números aparecem. */
export function mascararTelefoneLista(telefone: string | null | undefined): string {
  const d = (telefone ?? "").replace(/\D/g, "");
  if (d.length < 10) return "";
  const ddd = d.slice(0, 2);
  const fim = d.slice(-4);
  return `(${ddd}) ${"*".repeat(d.length - 6)}-${fim}`;
}
