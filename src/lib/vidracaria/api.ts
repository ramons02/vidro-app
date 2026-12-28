import { executarRecurso, type Resultado } from "@/lib/recurso";
import { documentoParaEnvio, tipoDoDocumento } from "@/lib/clientes/documento";
import { telefoneValido, somenteDigitos } from "@/lib/clientes/telefone";
import { emailValido } from "@/lib/auth/email";
import { UFS } from "@/lib/clientes/api";

export type { Resultado };

/** Cadastro único da vidraçaria (HU-30, FR-005). Todos obrigatórios, menos o e-mail e o contato de privacidade. */
export type DadosVidracaria = {
  nome: string;
  cnpj: string;
  logradouro: string;
  numero: string;
  bairro: string;
  cidade: string;
  uf: string;
  cep: string;
  telefone: string;
  email: string;
  /** Canal do titular no aviso de privacidade dos PDFs (HU-35); opcional. */
  contatoPrivacidade: string;
};

export type CampoVidracaria = keyof DadosVidracaria;

export const VAZIO: DadosVidracaria = {
  nome: "",
  cnpj: "",
  logradouro: "",
  numero: "",
  bairro: "",
  cidade: "",
  uf: "",
  cep: "",
  telefone: "",
  email: "",
  contatoPrivacidade: "",
};

export const MSG_VIDRACARIA = {
  semConexao: "Sem conexão. Conecte-se para ver ou alterar os dados da vidraçaria.",
  erro: "Não foi possível concluir agora. Tente novamente.",
  carregar: "Não foi possível carregar os dados da vidraçaria. Tente novamente.",
  salvos: "Dados salvos.",
  obrigatorio: "Campo obrigatório.",
  cnpj: "Informe um CNPJ válido.",
  uf: "Informe uma UF válida.",
  cep: "O CEP deve ter 8 números.",
  telefone: "Informe um telefone com DDD, de 10 ou 11 números.",
  email: "Informe um e-mail válido.",
  longo: "Texto acima do tamanho permitido.",
} as const;

const textos = { semConexao: MSG_VIDRACARIA.semConexao, falhaGenerica: MSG_VIDRACARIA.erro };

type Corpo = Record<CampoVidracaria, string | null>;

/** `dados` nulo quando o cadastro ainda não foi preenchido. */
export function buscarVidracaria() {
  return executarRecurso<Corpo | null>("/api/vidracaria", "", {}, { ...textos, falhaGenerica: MSG_VIDRACARIA.carregar });
}

export function salvarVidracaria(f: DadosVidracaria) {
  const corpo = {
    nome: f.nome.trim(),
    cnpj: documentoParaEnvio(f.cnpj),
    logradouro: f.logradouro.trim(),
    numero: f.numero.trim(),
    bairro: f.bairro.trim(),
    cidade: f.cidade.trim(),
    uf: f.uf,
    cep: f.cep.replace(/\D/g, ""),
    telefone: somenteDigitos(f.telefone),
    email: f.email.trim() === "" ? null : f.email.trim(),
    contatoPrivacidade: f.contatoPrivacidade.trim() === "" ? null : f.contatoPrivacidade.trim(),
  };
  return executarRecurso<Corpo>("/api/vidracaria", "", { method: "PUT", body: JSON.stringify(corpo) }, textos);
}

/** Texto do formulário a partir do que a API devolve. */
export function paraFormulario(d: Corpo | null): DadosVidracaria {
  if (!d) return { ...VAZIO };
  const t = (k: CampoVidracaria) => d[k] ?? "";
  return {
    nome: t("nome"),
    cnpj: t("cnpj"),
    logradouro: t("logradouro"),
    numero: t("numero"),
    bairro: t("bairro"),
    cidade: t("cidade"),
    uf: t("uf"),
    cep: t("cep"),
    telefone: t("telefone"),
    email: t("email"),
    contatoPrivacidade: t("contatoPrivacidade"),
  };
}

const LIMITES: Partial<Record<CampoVidracaria, number>> = { nome: 120, logradouro: 200, numero: 10, bairro: 80, cidade: 80, email: 254, contatoPrivacidade: 120 };

/** Valida no aparelho com as mesmas mensagens da API (que valida de novo). CNPJ de vidraçaria exige 14 caracteres. */
export function validarVidracaria(f: DadosVidracaria): Partial<Record<CampoVidracaria, string>> {
  const e: Partial<Record<CampoVidracaria, string>> = {};
  for (const c of ["nome", "logradouro", "numero", "bairro", "cidade"] as const) {
    if (f[c].trim() === "") e[c] = MSG_VIDRACARIA.obrigatorio;
    else if (f[c].trim().length > (LIMITES[c] ?? 0)) e[c] = MSG_VIDRACARIA.longo;
  }
  if (tipoDoDocumento(f.cnpj) !== "CNPJ") e.cnpj = MSG_VIDRACARIA.cnpj;
  if (!(UFS as readonly string[]).includes(f.uf)) e.uf = MSG_VIDRACARIA.uf;
  if (!/^\d{8}$/.test(f.cep.replace(/\D/g, ""))) e.cep = MSG_VIDRACARIA.cep;
  if (f.telefone.trim() === "" || !telefoneValido(f.telefone)) e.telefone = MSG_VIDRACARIA.telefone;
  if (f.email.trim() !== "" && (!emailValido(f.email) || f.email.trim().length > 254)) e.email = MSG_VIDRACARIA.email;
  if (f.contatoPrivacidade.trim().length > 120) e.contatoPrivacidade = MSG_VIDRACARIA.longo;
  return e;
}
