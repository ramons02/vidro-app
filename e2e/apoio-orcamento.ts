import { expect, type Page, type Route } from "@playwright/test";
import { EU, respostaOk, simularSessao } from "./apoio";

const AGORA = "2026-12-23T10:00:00-03:00";

export const mat = (id: number, nome: string, preco: string, extra: Record<string, unknown> = {}) => ({
  id,
  nome,
  categoria: "VIDRO",
  unidade: "M2",
  preco,
  precoAtualizadoEm: AGORA,
  ativo: true,
  emUso: false,
  ...extra,
});

export const MATERIAIS = [mat(1, "Comum incolor 4mm", "150.00"), mat(2, "Temperado incolor 8mm", "380.00"), mat(3, "Espelho 4mm", "450.00")];

export const CLIENTES = [
  { id: 12, nome: "Maria Fernandes", telefone: null, email: null, endereco: null, cidade: null, ativo: true, idLocal: null },
  { id: 7, nome: "Carlos Lima", telefone: null, email: null, endereco: null, cidade: null, ativo: true, idLocal: null },
  { id: 9, nome: "Antiga Ltda", telefone: null, email: null, endereco: null, cidade: null, ativo: false, idLocal: null },
];

export const LINHAS = [
  { id: 2, nome: "Suprema 25", precoMetro: "38.00", trespasseCm: "3.0", descontoAlturaCm: "4.0", ativo: true, dataHoraCriacao: AGORA, dataHoraAtualizacao: AGORA },
  { id: 3, nome: "Gold 30", precoMetro: "52.00", trespasseCm: "3.5", descontoAlturaCm: "4.5", ativo: true, dataHoraCriacao: AGORA, dataHoraAtualizacao: AGORA },
];

export const TIPOLOGIAS = [
  {
    id: 7,
    nome: "Janela 4 folhas",
    categoria: "ALUMINIO",
    folhas: 4,
    modelo: "JANELA",
    propria: false,
    linhaAluminioId: 2,
    linhaAluminioNome: "Suprema 25",
    trespasseCm: null,
    descontoAlturaCm: null,
    meiaEsquadria: true,
    ativo: true,
    dataHoraCriacao: AGORA,
  },
  {
    id: 9,
    nome: "Box 2 folhas",
    categoria: "VIDRO_TEMPERADO",
    folhas: 2,
    modelo: "BOX",
    propria: false,
    linhaAluminioId: null,
    linhaAluminioNome: null,
    trespasseCm: null,
    descontoAlturaCm: null,
    meiaEsquadria: null,
    ativo: true,
    dataHoraCriacao: AGORA,
  },
];

export const CORES = [
  { id: 1, nome: "Branco" },
  { id: 2, nome: "Preto" },
  { id: 3, nome: "Bronze" },
  { id: 4, nome: "Natural anodizado" },
];

type PedidoItem = {
  tipo?: string;
  materialId: number;
  larguraCm: string;
  alturaCm: string;
  quantidade: number;
  esquadria?: { tipologiaId: number; linhaId: number; corId: number };
};
export type Pedido = { idLocal: string; clienteId: number; descricao: string; percentualInstalacao: string; validadeDias: number; versao?: number; itens: PedidoItem[] };

/** Arredondamento HALF_UP em inteiros (centavos), só para o servidor falso. */
export function dto(p: Pedido, id: number, numero: number, versao: number) {
  const itens = p.itens.map((i, n) => {
    const preco = Number(MATERIAIS.find((m) => m.id === i.materialId)!.preco) * 100;
    const areaMilesimos = Math.round((Number(i.larguraCm) * 10 * Number(i.alturaCm) * 10 * i.quantidade) / 100);
    const centavos = Math.round((areaMilesimos / 10000) * preco);
    let esquadria: unknown = undefined;
    let valorItemCent = centavos;
    if (i.tipo === "ESQUADRIA" && i.esquadria) {
      const tip = TIPOLOGIAS.find((t) => t.id === i.esquadria!.tipologiaId)!;
      const lin = LINHAS.find((l) => l.id === i.esquadria!.linhaId)!;
      const cor = CORES.find((c) => c.id === i.esquadria!.corId)!;
      const L = Number(i.larguraCm);
      const A = Number(i.alturaCm);
      const t = Number(lin.trespasseCm);
      const d = Number(lin.descontoAlturaCm);
      const travessa = Math.round((L / tip.folhas + t) * 10) / 10;
      const montante = Math.round((A - d) * 10) / 10;
      const ang = tip.meiaEsquadria ? 45 : 90;
      const cortes = [
        { ordem: 1, peca: "Marco superior/inferior", perfil: "Marco " + lin.nome, quantidade: 2 * i.quantidade, medidaCm: L.toFixed(1), anguloGraus: ang },
        { ordem: 2, peca: "Marco lateral", perfil: "Marco " + lin.nome, quantidade: 2 * i.quantidade, medidaCm: A.toFixed(1), anguloGraus: ang },
        { ordem: 3, peca: "Folha travessa", perfil: "Travessa " + lin.nome, quantidade: 2 * tip.folhas * i.quantidade, medidaCm: travessa.toFixed(1), anguloGraus: 90 },
        { ordem: 4, peca: "Folha montante", perfil: "Montante " + lin.nome, quantidade: 2 * tip.folhas * i.quantidade, medidaCm: montante.toFixed(1), anguloGraus: 90 },
      ];
      const somaMm = cortes.reduce((s, c) => s + Math.round(Number(c.medidaCm) * 10) * c.quantidade, 0);
      const metros = somaMm / 1000;
      const perfilCent = Math.round(metros * Number(lin.precoMetro) * 100);
      valorItemCent = centavos + perfilCent;
      esquadria = {
        tipologiaId: tip.id,
        tipologiaNome: tip.nome,
        linhaId: lin.id,
        linhaNome: lin.nome,
        corId: cor.id,
        corNome: cor.nome,
        numFolhas: tip.folhas,
        marcoMeiaEsquadria: tip.meiaEsquadria,
        precoMetro: lin.precoMetro,
        trespasseCm: lin.trespasseCm,
        descontoAlturaCm: lin.descontoAlturaCm,
        perfilTotalM: metros.toFixed(3),
        valorPerfil: (perfilCent / 100).toFixed(2),
        cortes,
      };
    }
    return {
      id: 90 + n,
      posicao: n + 1,
      tipo: i.tipo ?? "VIDRO",
      materialId: i.materialId,
      vidroNome: MATERIAIS.find((m) => m.id === i.materialId)!.nome,
      vidroPrecoM2: MATERIAIS.find((m) => m.id === i.materialId)!.preco,
      larguraCm: i.larguraCm,
      alturaCm: i.alturaCm,
      quantidade: i.quantidade,
      areaM2: (areaMilesimos / 10000).toFixed(4),
      valorVidro: (centavos / 100).toFixed(2),
      valorItem: (valorItemCent / 100).toFixed(2),
      ...(esquadria ? { esquadria } : {}),
    };
  });
  const itensC = itens.reduce((s, i) => s + Math.round(Number(i.valorItem) * 100), 0);
  const inst = Math.round((itensC * Number(p.percentualInstalacao)) / 100);
  return {
    id,
    idLocal: p.idLocal,
    numero,
    numeroFormatado: `#${String(numero).padStart(4, "0")}`,
    clienteId: p.clienteId,
    clienteNome: CLIENTES.find((c) => c.id === p.clienteId)?.nome ?? "",
    descricao: p.descricao,
    status: "RASCUNHO",
    percentualInstalacao: p.percentualInstalacao,
    validadeDias: p.validadeDias,
    areaTotalM2: itens.reduce((s, i) => s + Number(i.areaM2), 0).toFixed(4),
    valorItens: (itensC / 100).toFixed(2),
    valorInstalacao: (inst / 100).toFixed(2),
    valorTotal: ((itensC + inst) / 100).toFixed(2),
    versao,
    atualizadoEm: AGORA,
    congeladoEm: null,
    itens,
  };
}

/** API falsa: materiais, clientes e orçamentos. Guarda o que o app enviou para conferência. */
export async function simularOrcamentos(page: Page) {
  const estado = { criados: new Map<string, ReturnType<typeof dto>>(), posts: [] as Pedido[], puts: [] as Pedido[], proximo: 1 };
  await simularSessao(page);
  await page.route("**/api/materiais**", (r) => r.fulfill(respostaOk("Materiais listados.", MATERIAIS)));
  await page.route("**/api/clientes**", (r) => r.fulfill(respostaOk("Clientes listados.", CLIENTES)));
  await page.route("**/api/linhas-aluminio**", (r) => r.fulfill(respostaOk("Linhas listadas.", LINHAS)));
  await page.route("**/api/tipologias**", (r) => r.fulfill(respostaOk("Tipologias listadas.", TIPOLOGIAS)));
  await page.route("**/api/cores-aluminio**", (r) => r.fulfill(respostaOk("Cores listadas.", CORES)));
  await page.route("**/api/orcamentos**", async (rota: Route) => {
    const req = rota.request();
    const caminho = new URL(req.url()).pathname;
    if (req.method() === "POST") {
      const p = req.postDataJSON() as Pedido;
      estado.posts.push(p);
      const existente = estado.criados.get(p.idLocal);
      if (existente) return rota.fulfill(respostaOk("Orçamento já sincronizado.", existente));
      const o = dto(p, 40 + estado.proximo, estado.proximo, 1);
      estado.proximo++;
      estado.criados.set(p.idLocal, o);
      return rota.fulfill(respostaOk("Orçamento criado.", o, 201));
    }
    if (req.method() === "PUT") {
      const p = req.postDataJSON() as Pedido;
      estado.puts.push(p);
      const atual = estado.criados.get(p.idLocal)!;
      const o = dto(p, atual.id, atual.numero, atual.versao + 1);
      estado.criados.set(p.idLocal, o);
      return rota.fulfill(respostaOk("Orçamento salvo.", o));
    }
    return rota.fulfill({ status: 404, json: { sucesso: false, mensagem: `sem rota ${caminho}`, erros: [] } });
  });
  return estado;
}

export async function entrar(page: Page) {
  await page.goto("/sistema");
  await page.getByLabel("E-mail", { exact: true }).fill(EU.email);
  await page.getByLabel("Senha", { exact: true }).fill("segredo123");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: "Olá, Ana" })).toBeVisible();
}

export async function abrirNovoOrcamento(page: Page) {
  await page.getByRole("link", { name: "Novo orçamento" }).first().click();
  await expect(page.getByRole("heading", { name: "Novo orçamento", level: 2 })).toBeVisible();
  await expect(page.getByRole("option", { name: "Maria Fernandes" })).toHaveCount(1);
}

export async function criarOrcamento(page: Page, cliente = "Maria Fernandes", descricao = "Box de banheiro") {
  await page.getByLabel("Cliente").selectOption({ label: cliente });
  await page.getByLabel("Descrição da obra").fill(descricao);
  await page.getByRole("button", { name: "Criar orçamento" }).click();
  await expect(page.getByText("Item 1", { exact: true })).toBeVisible();
  await escolherProduto(page);
}

/** Item de vidro novo exige produto (HU-36): vidro avulso já traz modelo e folhas. Item de esquadria fica como está. */
export async function escolherProduto(page: Page, n = 0) {
  if ((await page.getByLabel("Tipo do item").nth(n).inputValue()) !== "VIDRO") return;
  const produto = page.getByLabel("Produto").nth(n);
  if ((await produto.inputValue()) === "") await produto.selectOption("VIDRO_AVULSO");
}
