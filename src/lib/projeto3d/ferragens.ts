import { acabamentoDoNome, type Modelo } from "./maquete";
import { normalizar } from "./maquete/familia";
import type { ItemProjeto3d } from "./tipos";

export type GrupoLista = "Perfis" | "Vidro" | "Ferragens" | "Vedação" | "Acabamento" | "Instalação";

export type ItemLista = {
  chave: string;
  nome: string;
  grupo: GrupoLista;
  porPeca: number;
  noItem: number;
  /** Medida da peça de perfil, quando vem do orçamento. */
  medida?: string;
  /** A peça aparece na maquete (a quantidade vem da própria maquete). */
  visivel: boolean;
  /** Palavras que identificam o material parecido em Materiais (só na visão do sistema). */
  busca: RegExp | null;
  origem: "maquete" | "orcamento" | "padrao";
};

const CATALOGO: Record<string, { nome: string; grupo: GrupoLista; busca: RegExp | null }> = {
  marco: { nome: "Perfil do marco", grupo: "Perfis", busca: /marco/ },
  trilho: { nome: "Trilho", grupo: "Perfis", busca: /trilho/ },
  "trilho-sup": { nome: "Trilho superior de alumínio", grupo: "Perfis", busca: /trilho/ },
  "trilho-inf": { nome: "Trilho inferior de alumínio", grupo: "Perfis", busca: /trilho/ },
  "perfil-folha": { nome: "Perfil da folha", grupo: "Perfis", busca: /folha|perfil/ },
  "perfil-u": { nome: "Perfil U de fixação do vidro", grupo: "Perfis", busca: /perfil u|\bu\b|trilho/ },
  montante: { nome: "Montante", grupo: "Perfis", busca: /montante/ },
  travessa: { nome: "Travessa", grupo: "Perfis", busca: /travessa/ },
  roldana: { nome: "Roldana", grupo: "Ferragens", busca: /roldana/ },
  cantoneira: { nome: "Cantoneira de fixação da roldana", grupo: "Ferragens", busca: /cantoneira|roldana/ },
  cavalete: { nome: "Ferragem de suspensão do vidro (cavalete)", grupo: "Ferragens", busca: /cavalete|suspens|morsa/ },
  "guia-piso": { nome: "Guia de piso", grupo: "Ferragens", busca: /guia/ },
  concha: { nome: "Puxador concha", grupo: "Ferragens", busca: /concha|puxador/ },
  toalheiro: { nome: "Toalheiro (puxador do box)", grupo: "Ferragens", busca: /toalheiro|puxador/ },
  "dobradica-canto": { nome: "Dobradiça de canto", grupo: "Ferragens", busca: /dobradi[cç]a/ },
  "dobradica-box": { nome: "Dobradiça de box", grupo: "Ferragens", busca: /dobradi[cç]a/ },
  "dobradica-vidro": { nome: "Dobradiça vidro com vidro", grupo: "Ferragens", busca: /dobradi[cç]a/ },
  "pivo-sup": { nome: "Pivô superior", grupo: "Ferragens", busca: /piv[oô]/ },
  "pivo-piso": { nome: "Pivô inferior de piso", grupo: "Ferragens", busca: /piv[oô]/ },
  aranha: { nome: "Aranha (spider) de inox", grupo: "Ferragens", busca: /aranha|spider/ },
  borracha: { nome: "Borracha de vedação", grupo: "Vedação", busca: /borracha/ },
  guia: { nome: "Guia", grupo: "Ferragens", busca: /guia/ },
  fecho: { nome: "Fecho", grupo: "Ferragens", busca: /fecho/ },
  puxador: { nome: "Puxador", grupo: "Ferragens", busca: /puxador/ },
  "puxador-apoio": { nome: "Apoio do puxador", grupo: "Ferragens", busca: /puxador|apoio/ },
  braco: { nome: "Braço articulado", grupo: "Ferragens", busca: /bra[cç]o/ },
  pivo: { nome: "Pivô", grupo: "Ferragens", busca: /piv[oô]/ },
  dobradica: { nome: "Dobradiça", grupo: "Ferragens", busca: /dobradi[cç]a/ },
  fechadura: { nome: "Fechadura", grupo: "Ferragens", busca: /fechadura/ },
  macaneta: { nome: "Maçaneta", grupo: "Ferragens", busca: /ma[cç]aneta/ },
  trinco: { nome: "Trinco", grupo: "Ferragens", busca: /trinco/ },
  trava: { nome: "Trava", grupo: "Ferragens", busca: /trava/ },
  botao: { nome: "Botão de fixação", grupo: "Ferragens", busca: /bot[aã]o/ },
  corrimao: { nome: "Corrimão", grupo: "Ferragens", busca: /corrim[aã]o/ },
  presilha: { nome: "Presilha", grupo: "Ferragens", busca: /presilha/ },
  suporte: { nome: "Suporte de prateleira", grupo: "Ferragens", busca: /suporte/ },
  grampo: { nome: "Grampo de fixação", grupo: "Ferragens", busca: /grampo/ },
  calco: { nome: "Calço de apoio", grupo: "Ferragens", busca: /cal[cç]o/ },
  escova: { nome: "Escova de vedação", grupo: "Vedação", busca: /escova/ },
  gaxeta: { nome: "Gaxeta", grupo: "Vedação", busca: /gaxeta/ },
  batente: { nome: "Batente de vedação", grupo: "Vedação", busca: /batente/ },
  "pe-apoio": { nome: "Pé de apoio de borracha", grupo: "Ferragens", busca: /p[eé] de apoio|p[eé]/ },
};

const ROTULO_ACABAMENTO = { bisote: "Borda bisotê", lapidado: "Borda lapidada", polido: "Borda polida" } as const;

type Extra = { chave: string; nome: string; grupo: GrupoLista; qtd: number; busca: RegExp | null };

/** Itens da lista que não aparecem na maquete (parafusos, vedantes), por família e medida. */
function extras(m: Modelo): Extra[] {
  const perimetro = 2 * (m.larguraCm + m.alturaCm);
  const parafusos = Math.max(4, Math.ceil(perimetro / 40));
  const parafuso: Extra = { chave: "parafuso", nome: "Parafuso e bucha de fixação", grupo: "Instalação", qtd: parafusos, busca: /parafuso|bucha/ };
  const silicone: Extra = { chave: "silicone", nome: "Silicone de vedação", grupo: "Instalação", qtd: 1, busca: /silicone/ };
  switch (m.familia) {
    case "vidro-liso":
    case "espelho":
      return [{ chave: "fita", nome: m.familia === "espelho" ? "Fita dupla face ou cola para espelho" : "Silicone ou fita de fixação", grupo: "Instalação", qtd: 1, busca: /fita|cola|silicone/ }];
    case "tampo":
      return [];
    case "vitrine":
      return [{ chave: "cola", nome: "Cola para vidro", grupo: "Instalação", qtd: 1, busca: /cola/ }];
    case "fachada":
      return [{ chave: "silicone", nome: "Silicone estrutural", grupo: "Instalação", qtd: Math.max(1, Math.ceil(perimetro / 300)), busca: /silicone/ }];
    case "guarda-corpo":
      return [
        { chave: "suporte-corrimao", nome: "Suporte do corrimão", grupo: "Ferragens", qtd: Math.ceil(m.larguraCm / 100) + 1, busca: /suporte/ },
        { chave: "bucha-botao", nome: "Bucha e parafuso dos botões", grupo: "Instalação", qtd: m.pecas.filter((p) => p.tipo === "botao").length, busca: /parafuso|bucha/ },
      ];
    case "box-canto":
      return [{ chave: "cantoneira-parede", nome: "Cantoneira de parede", grupo: "Ferragens", qtd: 2, busca: /cantoneira/ }, parafuso, silicone];
    default:
      return [parafuso, silicone];
  }
}

/**
 * Lista de perfis, ferragens, vedações e vidro da peça. As quantidades de tudo o que aparece na maquete vêm da própria
 * maquete (cada peça tem sua chave), então lista e desenho nunca discordam. Sem ferragens no orçamento (HU-11 e HU-12),
 * a lista é sugerida por modelo e não traz preço. Com os cortes do orçamento (sistema), os perfis vêm deles.
 */
export function listaDaMaquete(
  m: Modelo,
  item: Pick<ItemProjeto3d, "vidro" | "rotulo" | "quantidade">,
  cortes?: { peca: string; perfil: string; quantidade: number; medidaCm: string }[] | null,
): ItemLista[] {
  const q = Math.max(1, item.quantidade || 1);
  const contagem = new Map<string, number>();
  for (const p of m.pecas) if (p.tipo) contagem.set(p.tipo, (contagem.get(p.tipo) ?? 0) + 1);
  const lista: ItemLista[] = [];
  const ordem: GrupoLista[] = ["Perfis", "Vidro", "Ferragens", "Vedação", "Acabamento", "Instalação"];
  const doOrcamento = !!cortes && cortes.length > 0;
  for (const [chave, n] of contagem) {
    const cat = CATALOGO[chave];
    if (chave === "vidro") {
      lista.push({ chave, nome: `${m.familia === "espelho" ? "Espelho" : "Vidro"} ${item.vidro}`.trim(), grupo: "Vidro", porPeca: n, noItem: n * q, visivel: true, busca: null, origem: "maquete" });
    } else if (chave === "espelho") {
      lista.push({ chave, nome: `Espelho ${item.vidro}`.trim(), grupo: "Vidro", porPeca: n, noItem: n * q, visivel: true, busca: null, origem: "maquete" });
    } else if (chave === "borda") {
      const ac = acabamentoDoNome(`${item.rotulo} ${item.vidro}`);
      if (ac) lista.push({ chave, nome: ROTULO_ACABAMENTO[ac], grupo: "Acabamento", porPeca: 1, noItem: q, visivel: true, busca: null, origem: "maquete" });
    } else if (cat) {
      if (doOrcamento && cat.grupo === "Perfis") continue;
      lista.push({ chave, nome: cat.nome, grupo: cat.grupo, porPeca: n, noItem: n * q, visivel: true, busca: cat.busca, origem: "maquete" });
    }
  }
  if (doOrcamento) {
    cortes!.forEach((c, i) =>
      lista.push({ chave: `corte-${i}`, nome: `${c.peca} (${c.perfil})`, grupo: "Perfis", porPeca: Math.max(1, Math.round(c.quantidade / q)), noItem: c.quantidade, medida: `${c.medidaCm} cm`, visivel: false, busca: new RegExp(normalizar(c.perfil).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), origem: "orcamento" }),
    );
  }
  for (const e of extras(m)) {
    if (e.qtd > 0) lista.push({ chave: e.chave, nome: e.nome, grupo: e.grupo, porPeca: e.qtd, noItem: e.qtd * q, visivel: false, busca: e.busca, origem: "padrao" });
  }
  return lista.sort((a, b) => ordem.indexOf(a.grupo) - ordem.indexOf(b.grupo));
}

type MaterialBasico = { id?: number; nome: string; categoria: string };

/** Material cadastrado com nome parecido com o item (ferragem, acessório ou perfil), para a visão do sistema. */
export function acharMaterial(item: ItemLista, materiais: MaterialBasico[]): MaterialBasico | null {
  if (!item.busca || item.grupo === "Vidro" || item.grupo === "Acabamento") return null;
  const aceitas = item.grupo === "Perfis" ? ["PERFIL"] : ["FERRAGEM", "ACESSORIO"];
  return materiais.find((mt) => aceitas.includes(mt.categoria) && item.busca!.test(normalizar(mt.nome))) ?? null;
}
