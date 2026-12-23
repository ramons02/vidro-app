/** Abas do relatório do orçamento aprovado (FR-007). A da HU-18 entra aqui ao ser entregue. */
export type AbaRelatorio = { id: string; rotulo: string; disponivel: boolean };

export const MSG_EM_BREVE = "Disponível em breve.";

export const abasRelatorio: AbaRelatorio[] = [
  { id: "proposta", rotulo: "Proposta", disponivel: true },
  { id: "tempera", rotulo: "Projeto p/ têmpera", disponivel: true },
  { id: "corte", rotulo: "Plano de corte", disponivel: true },
  { id: "guia", rotulo: "Guia instalador/cliente", disponivel: false },
];
