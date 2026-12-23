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

type PedidoItem = { materialId: number; larguraCm: string; alturaCm: string; quantidade: number };
type Pedido = { idLocal: string; clienteId: number; descricao: string; percentualInstalacao: string; validadeDias: number; versao?: number; itens: PedidoItem[] };

/** Arredondamento HALF_UP em inteiros (centavos), só para o servidor falso. */
function dto(p: Pedido, id: number, numero: number, versao: number) {
  const itens = p.itens.map((i, n) => {
    const preco = Number(MATERIAIS.find((m) => m.id === i.materialId)!.preco) * 100;
    const areaMilesimos = Math.round((Number(i.larguraCm) * 10 * Number(i.alturaCm) * 10 * i.quantidade) / 100);
    const centavos = Math.round((areaMilesimos / 10000) * preco);
    return {
      id: 90 + n,
      posicao: n + 1,
      tipo: "VIDRO",
      materialId: i.materialId,
      vidroNome: MATERIAIS.find((m) => m.id === i.materialId)!.nome,
      vidroPrecoM2: MATERIAIS.find((m) => m.id === i.materialId)!.preco,
      larguraCm: i.larguraCm,
      alturaCm: i.alturaCm,
      quantidade: i.quantidade,
      areaM2: (areaMilesimos / 10000).toFixed(4),
      valorVidro: (centavos / 100).toFixed(2),
      valorItem: (centavos / 100).toFixed(2),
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
  await expect(page.getByText("Item 1")).toBeVisible();
}
