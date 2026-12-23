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
  nome: "Informe o nome da tipologia.",
  nomeLongo: "O nome deve ter no máximo 80 caracteres.",
  nomeRepetido: "Já existe uma tipologia com esse nome.",
  linha: "Escolha a linha do perfil.",
  linhaInativa: "Escolha uma linha de alumínio ativa.",
  cadastreLinha: "Cadastre uma linha de alumínio antes de criar esta tipologia.",
  semConexaoSalvar: "Sem conexão. Conecte-se para salvar a tipologia.",
  erroSalvar: "Não foi possível salvar a tipologia. Tente novamente.",
  cadastrada: "Tipologia cadastrada.",
  excluida: "Tipologia excluída.",
  confirmarExclusao: "Esta tipologia sairá da biblioteca. Orçamentos já feitos não mudam.",
  erroExcluir: "Não foi possível excluir a tipologia. Tente novamente.",
} as const;

export type TipologiaDados = {
  nome: string;
  categoria: CategoriaTipologia;
  folhas: number;
  modelo: ModeloTipologia;
  linhaAluminioId?: number;
  trespasseCm?: string;
  descontoAlturaCm?: string;
  meiaEsquadria?: boolean;
};
