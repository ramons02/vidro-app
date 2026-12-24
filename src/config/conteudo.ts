import type { NomeIcone } from "@/components/Icone";

/**
 * Textos do site institucional (HU-24, FR-013). Os donos revisam o texto editando só este arquivo;
 * o teste conteudo.test.ts protege a regra de uso próprio (sem termos de produto para terceiros).
 */
export type Servico = { icone: NomeIcone; titulo: string; descricao: string };
export type Passo = { titulo: string; descricao: string };

export const conteudo = {
  slogan: "Tudo em vidros em um só lugar",
  banner: {
    etiqueta: "Vidraçaria e esquadrias de alumínio",
    apoio:
      "Box, portas, janelas, sacadas, guarda-corpos e espelhos, da medição à instalação, com a qualidade e o cuidado da Arte Vidros.",
  },
  servicos: {
    titulo: "Nossos serviços",
    apoio: "Soluções em vidro e alumínio para casas, apartamentos e empresas.",
    itens: [
      { icone: "grid", titulo: "Box de banheiro", descricao: "Box frontal e de canto em vidro temperado, sob medida para o seu banheiro." },
      { icone: "box", titulo: "Portas e divisórias", descricao: "Portas pivotantes e de correr em vidro temperado, com acabamento e ferragens de qualidade." },
      { icone: "grid", titulo: "Janelas e esquadrias de alumínio", descricao: "Janelas de 2 e 4 folhas, portas de correr e maxim-ar, nas principais linhas e cores." },
      { icone: "box", titulo: "Sacadas e envidraçamentos", descricao: "Fechamento de sacadas e varandas, com vedação e deslizamento perfeitos." },
      { icone: "grid", titulo: "Guarda-corpos", descricao: "Segurança e transparência para escadas, sacadas e mezaninos." },
      { icone: "layers", titulo: "Espelhos e vidro comum", descricao: "Espelhos lapidados, tampos de mesa e vidros em geral, cortados na medida." },
    ] satisfies Servico[],
  },
  atendimento: {
    titulo: "Como atendemos",
    passos: [
      { titulo: "Visita e medição", descricao: "Vamos até você, medimos o vão e indicamos a melhor solução em vidro ou esquadria." },
      { titulo: "Orçamento claro", descricao: "Você recebe a proposta com a nossa logo, os itens e o valor, direto no WhatsApp." },
      { titulo: "Produção e instalação", descricao: "Cortamos, produzimos e instalamos, e na entrega você confere tudo e assina." },
    ] satisfies Passo[],
  },
  esquadrias: {
    titulo: "Esquadrias de alumínio sob medida",
    texto:
      "Trabalhamos com as principais linhas de alumínio, com cortes precisos, inclusive em meia esquadria (45°), para um acabamento sem frestas.",
    beneficios: [
      "Janelas de correr, maxim-ar e portas",
      "Várias cores de perfil e tipos de vidro",
      "Instalação com entrega conferida e assinada por você",
    ],
  },
  equipe: {
    titulo: "Área da equipe",
    texto: "Entre para acessar orçamentos, obras e clientes da Arte Vidros.",
  },
};

/** Todos os textos, para o teste de termos proibidos e de emoji. */
export function todosOsTextos(): string[] {
  const c = conteudo;
  return [
    c.slogan,
    c.banner.etiqueta,
    c.banner.apoio,
    c.servicos.titulo,
    c.servicos.apoio,
    ...c.servicos.itens.flatMap((s) => [s.titulo, s.descricao]),
    c.atendimento.titulo,
    ...c.atendimento.passos.flatMap((p) => [p.titulo, p.descricao]),
    c.esquadrias.titulo,
    c.esquadrias.texto,
    ...c.esquadrias.beneficios,
    c.equipe.titulo,
    c.equipe.texto,
  ];
}
