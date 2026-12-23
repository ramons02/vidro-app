import type { Etapa, GuiaObra, Lista } from "@/lib/guiaObra/tipos";

export const INSTALADOR = [
  "Separar as barras por perfil (marco, travessa, montante) conforme o plano de corte",
  "Cortar o marco em meia esquadria (45° e 45°)",
  "Cortar travessas e montantes das folhas em corte reto (90°)",
  "Montar o marco com cantoneiras e vedar os cantos",
  "Montar as folhas, rodízios, fecho e escovas de vedação",
  "Instalar o vidro com gaxeta e conferir esquadro e prumo",
  "Fixar no vão, vedar com silicone neutro e testar o deslizamento",
];

export const CLIENTE = [
  "Medidas e acabamento conferem com a proposta",
  "Abertura, fechamento e travas funcionando",
  "Vidros sem trincas ou riscos",
  "Local limpo e entulho retirado",
  "Orientações de uso e garantia recebidas",
];

export function lista(tipo: "INSTALADOR" | "CLIENTE", textos: string[], inicio: number, feitas = 0): Lista {
  const etapas: Etapa[] = textos.map((descricao, i) => ({
    id: inicio + i,
    ordem: i + 1,
    descricao,
    concluida: i < feitas,
    concluidaEm: i < feitas ? "2026-12-23T09:00:00-03:00" : null,
  }));
  return {
    lista: tipo,
    titulo: tipo === "INSTALADOR" ? "Guia do instalador: separação, corte e montagem" : "Guia do cliente: conferência da entrega",
    concluidas: feitas,
    total: textos.length,
    etapas,
  };
}

export function guia(extra: Partial<GuiaObra> & { feitasInstalador?: number; feitasCliente?: number } = {}): GuiaObra {
  const { feitasInstalador = 0, feitasCliente = 0, ...resto } = extra;
  return {
    orcamentoId: 41,
    numero: "#0148",
    cliente: "Maria Fernandes",
    tipoGuia: "ESQUADRIA",
    listas: [lista("INSTALADOR", INSTALADOR, 11, feitasInstalador), lista("CLIENTE", CLIENTE, 21, feitasCliente)],
    podeAssinar: false,
    entrega: null,
    ...resto,
  };
}

export const rotaGuia = (dados: () => GuiaObra) => ({
  metodo: "GET",
  caminho: /guia-obra\/41$/,
  responder: () => ({ status: 200, corpo: { dados: dados() } }),
});
