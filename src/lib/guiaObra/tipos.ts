export type ListaGuia = "INSTALADOR" | "CLIENTE";

export type Etapa = { id: number; ordem: number; descricao: string; concluida: boolean; concluidaEm: string | null };

export type Lista = { lista: ListaGuia; titulo: string; concluidas: number; total: number; etapas: Etapa[] };

export type Entrega = { assinadoEm: string; usuario: string };

export type GuiaObra = {
  orcamentoId: number;
  numero: string;
  cliente: string;
  tipoGuia: "ESQUADRIA" | "VIDRO";
  listas: Lista[];
  podeAssinar: boolean;
  entrega: Entrega | null;
};

export type EtapaAtualizada = { etapa: Etapa; lista: ListaGuia; concluidas: number; total: number; podeAssinar: boolean };

export const MSG_GUIA = {
  semConexaoMarcar: "Sem conexão. Conecte-se para marcar etapas.",
  semConexaoVer: "Sem conexão. Conecte-se para ver a guia.",
  semConexaoAssinar: "Sem conexão. Conecte-se para assinar.",
  carregar: "Não foi possível carregar a guia. Tente novamente.",
  falha: "Não foi possível concluir agora. Tente novamente.",
  sincronizar: "Sincronize o orçamento antes de abrir a guia.",
  pendentes: "Conclua todas as etapas antes de assinar.",
  tituloAssinatura: "Assinatura final de entrega (cliente)",
  confirmar: "Confirmar a entrega? Depois de assinada, a entrega não pode ser desfeita.",
  soVidro: "Orçamento só com vidro: a lista do instalador traz as etapas de vidro.",
  somenteLeitura: "Entrega assinada: as listas ficam somente para leitura.",
} as const;

const FORMATO = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** "2026-12-23T16:40:00-03:00" vira "23/12/2026 16:40". */
export function dataHoraBr(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return FORMATO.format(d).replace(",", "");
}

export const contador = (concluidas: number, total: number) => `${concluidas} de ${total} concluídos`;
