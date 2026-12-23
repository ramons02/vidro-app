export type TipoAgendamento = "MEDICAO" | "INSTALACAO";
export type SituacaoAgendamento = "AGENDADO" | "CANCELADO";
export type RotuloDia = "HOJE" | "AMANHA" | null;

/** Compromisso como a API devolve (HU-20). Data AAAA-MM-DD e hora HH:mm, no fuso America/Sao_Paulo. */
export type Agendamento = {
  id: number;
  tipo: TipoAgendamento;
  cliente: { id: number; nome: string };
  orcamento: { id: number; numero: string } | null;
  data: string;
  hora: string;
  endereco: string;
  observacao: string | null;
  situacao: SituacaoAgendamento;
  rotuloDia: RotuloDia;
  /** Avisos que não bloqueiam, como o conflito de horário. */
  avisos?: string[];
};

export type AgendamentoEntrada = {
  tipo: TipoAgendamento;
  clienteId: number;
  orcamentoId: number | null;
  data: string;
  hora: string;
  endereco: string;
  observacao: string | null;
};

export const MSG_AGENDA = {
  semConexao: "Sem conexão. Conecte-se para usar a agenda.",
  carregar: "Não foi possível carregar a agenda. Tente novamente.",
  falha: "Não foi possível concluir agora. Tente novamente.",
  vazio: "Nenhum compromisso marcado.",
  conflito: "Já existe compromisso neste horário.",
  tipo: "Informe o tipo do compromisso.",
  cliente: "Informe o cliente.",
  data: "Informe a data.",
  dataPassada: "A data não pode ser anterior a hoje.",
  hora: "Informe uma hora válida.",
  endereco: "Informe o endereço.",
  enderecoLongo: "O endereço deve ter até 200 caracteres.",
  observacaoLonga: "A observação deve ter até 200 caracteres.",
  cancelado: "Compromisso cancelado não pode ser editado.",
} as const;
