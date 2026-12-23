import { arredondarHalfUp, cmBr } from "@/lib/projetoTempera/tipos";
import { escalar } from "@/lib/decimal";

/** Plano de corte como a API devolve (HU-17). Medidas e metros chegam como texto decimal com ponto. */
export type PecaCorte = { itemId: number; peca: string; medidaCm: string; angulo: string };
export type BarraCorte = { numero: number; usadoCm: string; sobraCm: string; pecas: PecaCorte[] };
export type GrupoCorte = { perfil: string; cor: string; totalPecas: number; totalMetros: string; barras: BarraCorte[] };
export type LinhaUsada = { linha: string; trespasseCm: string; descontoAlturaCm: string };
export type ForaDaBarra = { itemId: number; peca: string; medidaCm: string };
export type EnvioCorte = { id: number; enviadoEm: string };

export type PlanoCorte = {
  orcamentoId: number;
  numero: string;
  cliente: string;
  comprimentoBarraCm: string;
  perdaSerraCm: string;
  linhasUsadas: LinhaUsada[];
  totalPerfilMetros: string;
  totalBarras: number;
  grupos: GrupoCorte[];
  pecasForaDaBarra: ForaDaBarra[];
  avisos: string[];
  podeEnviar: boolean;
  envios: EnvioCorte[];
};

export type ParametrosCorte = { comprimentoBarraCm: string; perdaSerraCm: string };

export const MSG_CORTE = {
  semConexaoEnvio: "Sem conexão. Conecte-se para enviar.",
  semConexaoVer: "Sem conexão. Conecte-se para ver o plano de corte.",
  semConexaoSalvar: "Sem conexão. Conecte-se para salvar.",
  carregar: "Não foi possível carregar o plano de corte. Tente novamente.",
  falha: "Não foi possível concluir agora. Tente novamente.",
  sincronizar: "Sincronize o orçamento antes de abrir o plano de corte.",
  semEsquadria: "Este orçamento não tem esquadria de alumínio.",
  perdaSerra: "A perda de serra deve ficar entre 0 e 1 cm.",
  barra: "O comprimento da barra deve ser maior que zero e no máximo 1.200 cm.",
} as const;

/** Mesma conta e mesmo texto da API para a peça maior que a barra. */
export const avisoPecaMaior = (medidaCm: string, barraCm: string) =>
  `Peça de ${cmBr(medidaCm)} cm maior que a barra de ${cmBr(barraCm)} cm.`;

/** Centímetros para a tela: 1 casa, vírgula decimal, HALF_UP sem ponto flutuante. */
export function cm1Br(valor: string): string {
  return cmBr(arredondarHalfUp(valor, 1));
}

/** Metros para a tela: 2 casas, vírgula decimal, HALF_UP. */
export function metrosBr(valor: string): string {
  return arredondarHalfUp(valor, 2).replace(".", ",");
}

/** Medida em décimos de cm (inteiro), para proporções do desenho sem ponto flutuante. */
export function decimos(valor: string): number {
  return Number(escalar(valor, 1));
}

/** Texto acessível da barra: "Barra 1: usado 520,6 cm, sobra 79,4 cm". */
export const resumoBarra = (b: BarraCorte) => `Barra ${b.numero}: usado ${cm1Br(b.usadoCm)} cm, sobra ${cm1Br(b.sobraCm)} cm`;
