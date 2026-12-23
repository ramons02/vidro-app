export type LinhaAluminio = {
  id: number;
  nome: string;
  /** Texto decimal com ponto e 2 casas, por exemplo "38.00". */
  precoMetro: string;
  /** Texto decimal com ponto e 1 casa, por exemplo "3.0". */
  trespasseCm: string;
  /** Texto decimal com ponto e 1 casa, por exemplo "4.0". */
  descontoAlturaCm: string;
  ativo: boolean;
  dataHoraCriacao: string;
  dataHoraAtualizacao: string;
};

export type LinhaDados = {
  nome: string;
  precoMetro: string;
  trespasseCm: string;
  descontoAlturaCm: string;
};

export const MSG_LINHAS = {
  semConexao: "Sem conexão. Conecte-se para alterar as linhas.",
  semConexaoLista: "Sem conexão. Conecte-se para ver as linhas.",
  erro: "Não foi possível concluir agora. Tente novamente.",
  carregar: "Não foi possível carregar as linhas. Tente novamente.",
  vazia: "Nenhuma linha cadastrada. Toque em Nova linha para começar.",
  nome: "Informe o nome da linha.",
  preco: "Informe um preço maior que zero.",
  trespasseNegativo: "O trespasse não pode ser negativo.",
  descontoNegativo: "O desconto não pode ser negativo.",
  trespasseVazio: "Informe o trespasse.",
  descontoVazio: "Informe o desconto.",
  limite: "Valor fora do limite permitido.",
  nomeRepetido: "Já existe uma linha com esse nome.",
  nomeRepetidoInativa: "Já existe uma linha com esse nome. Ela está inativa: use Mostrar inativas e Reativar.",
  confirmarInativar:
    "Esta linha pode estar em uso. Para não perder orçamentos e tipologias, ela será inativada em vez de excluída.",
} as const;
