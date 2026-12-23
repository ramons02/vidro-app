/** Projeto para têmpera como a API devolve (HU-16). Medidas e áreas chegam como texto decimal com ponto. */
export type Lapidacao = "RETA" | "POLIDA" | "BISOTE";
export type CanalEnvio = "PDF" | "WHATSAPP";

export type Fornecedor = { id: number; nome: string; whatsapp: string | null };

export type Peca = {
  itemId: number;
  peca: string;
  quantidade: number;
  larguraCm: string;
  alturaCm: string;
  espessuraMm: number | null;
  tipoVidro: string;
  lapidacao: Lapidacao;
  furosQuantidade: number;
  furoDiametroMm: string | null;
  observacao: string | null;
  areaM2: string;
  erro: string | null;
  descontoVidroLarguraCm: string | null;
  descontoVidroAlturaCm: string | null;
};

export type Grupo = { fornecedor: Fornecedor | null; pecas: Peca[]; areaTotalM2: string };

export type Envio = { id: number; canal: CanalEnvio; fornecedor: string; enviadoEm: string };

export type ProjetoTempera = {
  orcamentoId: number;
  numero: string;
  cliente: string;
  grupos: Grupo[];
  areaTotalM2: string;
  itensForaDaTempera: number;
  avisos: string[];
  podeEnviar: boolean;
  envios: Envio[];
};

export type ItemDados = {
  lapidacao: Lapidacao;
  furosQuantidade: number;
  furoDiametroMm: string | null;
  observacao: string | null;
};

export const ROTULO_LAPIDACAO: Record<Lapidacao, string> = { RETA: "Reta", POLIDA: "Polida", BISOTE: "Bisotê" };
export const ROTULO_CANAL: Record<CanalEnvio, string> = { PDF: "PDF", WHATSAPP: "WhatsApp" };

export const MSG_TEMPERA = {
  semConexaoEnvio: "Sem conexão. Conecte-se para enviar.",
  semConexaoVer: "Sem conexão. Conecte-se para ver o projeto para têmpera.",
  semConexaoSalvar: "Sem conexão. Conecte-se para salvar.",
  semConexaoFolgas: "Sem conexão. Conecte-se para atualizar as folgas.",
  carregar: "Não foi possível carregar o projeto para têmpera. Tente novamente.",
  falha: "Não foi possível concluir agora. Tente novamente.",
  sincronizar: "Sincronize o orçamento antes de abrir o projeto para têmpera.",
  vazio: "Este orçamento não tem vidro temperado.",
  semWhatsapp: "O fornecedor não tem WhatsApp cadastrado.",
  envioRegistrado: "Há envio registrado; as folgas não podem mais ser atualizadas.",
  furos: "Quantidade de furos inválida.",
  diametro: "Informe o diâmetro dos furos.",
  diametroInvalido: "Diâmetro dos furos inválido.",
  observacao: "A observação deve ter no máximo 200 caracteres.",
  semFornecedor: "Sem fornecedor",
} as const;

export const MSG_FORA = (n: number) =>
  n === 1 ? "1 item de vidro não temperado ficou de fora." : `${n} itens de vidro não temperado ficaram de fora.`;

/** "47.0" vira "47,0". */
export function cmBr(valor: string): string {
  return valor.replace(".", ",");
}

/** Mensagem pronta do WhatsApp; não leva nome nem telefone do cliente. */
export function mensagemWhatsapp(p: ProjetoTempera, g: Grupo): string {
  const pecas = g.pecas.reduce((s, x) => s + x.quantidade, 0);
  return `Olá! Segue o projeto para têmpera do orçamento ${p.numero} da Arte Vidros: ${pecas} peça${pecas === 1 ? "" : "s"}, ${areaBr(g.areaTotalM2)} m².`;
}

const FORMATO = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** "2026-12-23T10:15:00-03:00" vira "23/12/2026 10:15" (horário de Brasília). */
export function dataHoraBr(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return FORMATO.format(d).replace(",", "");
}

/** Arredonda um decimal em texto (ponto) para `casas` casas, HALF_UP, sem ponto flutuante: "2.0492" vira "2.05". */
export function arredondarHalfUp(valor: string, casas: number): string {
  const m = /^(\d+)(?:\.(\d*))?$/.exec(valor.trim());
  if (!m) return valor;
  const frac = (m[2] ?? "").padEnd(casas + 1, "0");
  let n = BigInt(m[1] + frac.slice(0, casas));
  if (frac.charCodeAt(casas) >= 53) n += BigInt(1);
  const s = n.toString().padStart(casas + 1, "0");
  return casas > 0 ? `${s.slice(0, -casas)}.${s.slice(-casas)}` : s;
}

/** Área em m² para a tela: 2 casas, vírgula decimal. */
export function areaBr(valor: string): string {
  return arredondarHalfUp(valor, 2).replace(".", ",");
}
