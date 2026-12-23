export type CategoriaTipologia = "VIDRO_TEMPERADO" | "VIDRO_COMUM" | "ALUMINIO";
export type ModeloTipologia = "JANELA" | "PORTA" | "BOX" | "VIDRO_FIXO";

export type Tipologia = {
  id: number;
  nome: string;
  categoria: CategoriaTipologia;
  folhas: number;
  modelo: ModeloTipologia;
  propria: boolean;
  linhaAluminioId: number | null;
  linhaAluminioNome: string | null;
  /** Texto decimal com ponto e 1 casa, por exemplo "3.0"; nulo nas tipologias de vidro e nas da biblioteca. */
  trespasseCm: string | null;
  descontoAlturaCm: string | null;
  meiaEsquadria: boolean | null;
  ativo: boolean;
  dataHoraCriacao: string;
};

export const ROTULO_CATEGORIA: Record<CategoriaTipologia, string> = {
  VIDRO_TEMPERADO: "Vidro temperado",
  VIDRO_COMUM: "Vidro comum",
  ALUMINIO: "Alumínio",
};

export const ROTULO_MODELO: Record<ModeloTipologia, string> = {
  JANELA: "Janela",
  PORTA: "Porta",
  BOX: "Box",
  VIDRO_FIXO: "Vidro fixo",
};

export const MSG_TIPOLOGIAS = {
  semCopia: "Sem conexão e sem biblioteca salva neste aparelho. Conecte-se uma vez para carregar.",
  falha: "Não foi possível carregar as tipologias. Tente de novo.",
  semConexao: "Sem conexão. Usando a biblioteca guardada neste aparelho.",
  vazioFiltro: "Nenhuma tipologia nesta categoria.",
  minhasVazio: 'Você ainda não cadastrou tipologias. Toque em "+ Nova tipologia".',
  semLinhas: "Nenhuma linha de alumínio cadastrada.",
} as const;
