/**
 * Contatos do site (HU-24, FR-011, FR-012). Vêm de variáveis de ambiente lidas no servidor,
 * todas opcionais. Valor ausente ou inválido: o item não aparece. Em caso de valor inválido,
 * o log traz só o nome da variável, nunca o valor.
 */
export type ContatosSite = {
  whatsapp?: string;
  telefone?: string;
  email?: string;
  endereco?: string;
  instagram?: string;
  facebook?: string;
};

type Ambiente = Record<string, string | undefined>;

export const MENSAGEM_ORCAMENTO = "Olá, gostaria de pedir um orçamento.";

function telefone(valor: string): string | null {
  if (!/^[0-9 ()-]+$/.test(valor)) return null;
  const digitos = valor.replace(/\D/g, "");
  return digitos.length === 10 || digitos.length === 11 ? digitos : null;
}

function email(valor: string): string | null {
  return valor.length <= 120 && /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/.test(valor) ? valor : null;
}

function endereco(valor: string): string | null {
  return valor.length <= 200 && !/[<>]/.test(valor) ? valor : null;
}

function urlHttps(valor: string): string | null {
  if (valor.length > 300) return null;
  try {
    const u = new URL(valor);
    if (u.protocol !== "https:" || !u.hostname.includes(".") || u.username || u.password) return null;
    return u.toString();
  } catch {
    return null;
  }
}

const REGRAS: [keyof ContatosSite, string, (v: string) => string | null][] = [
  ["whatsapp", "SITE_WHATSAPP", telefone],
  ["telefone", "SITE_TELEFONE", telefone],
  ["email", "SITE_EMAIL", email],
  ["endereco", "SITE_ENDERECO", endereco],
  ["instagram", "SITE_INSTAGRAM", urlHttps],
  ["facebook", "SITE_FACEBOOK", urlHttps],
];

export function lerContatos(env: Ambiente = process.env): ContatosSite {
  const contatos: ContatosSite = {};
  for (const [campo, nome, validar] of REGRAS) {
    const bruto = env[nome]?.trim();
    if (!bruto) continue;
    const valido = validar(bruto);
    if (valido === null) {
      console.warn(`Variável ${nome} ignorada: formato inválido.`);
      continue;
    }
    contatos[campo] = valido;
  }
  return contatos;
}

export function temContato(c: ContatosSite): boolean {
  return Object.values(c).some((v) => !!v);
}

/** (31) 90000-0000 ou (31) 3333-4444. */
export function formatarTelefone(digitos: string): string {
  const ddd = digitos.slice(0, 2);
  const resto = digitos.slice(2);
  const corte = resto.length - 4;
  return `(${ddd}) ${resto.slice(0, corte)}-${resto.slice(corte)}`;
}

export function linkWhatsapp(c: ContatosSite): string | null {
  return c.whatsapp ? `https://wa.me/55${c.whatsapp}?text=${encodeURIComponent(MENSAGEM_ORCAMENTO)}` : null;
}
