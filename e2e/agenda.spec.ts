import { expect, test, type Page } from "@playwright/test";
import { conferirSemRolagemHorizontal, entrarEAbrirModulo, respostaErro, respostaOk, simularSessao } from "./apoio";
import { propostaFalsa } from "./apoio-proposta";

test.setTimeout(90_000);

type Comp = {
  id: number;
  tipo: "MEDICAO" | "INSTALACAO";
  clienteId: number;
  orcamentoId: number | null;
  data: string;
  hora: string;
  endereco: string;
  observacao: string | null;
  situacao: "AGENDADO" | "CANCELADO";
};

const CLIENTES = [
  { id: 5, nome: "Ana Paula Lima", telefone: null, email: null, endereco: "Rua das Acácias, 120", cidade: "Belo Horizonte", ativo: true, idLocal: null },
  { id: 7, nome: "Carlos Lima", telefone: null, email: null, endereco: null, cidade: null, ativo: true, idLocal: null },
];
const ORCAMENTOS = [
  { id: 144, idLocal: "00000000-0000-4000-8000-000000000144", numero: 144, numeroFormatado: "#0144", clienteNome: "Ana Paula Lima", descricao: "Janela 4 folhas", valorTotal: "3150.00", status: "APROVADO", enviadoEm: null, decididoEm: null, assinado: false, atualizadoEm: "2026-12-20T10:00:00-03:00" },
];

const nomeDe = (id: number) => CLIENTES.find((c) => c.id === id)!.nome;

/** API falsa da agenda: o estado vive aqui, ordenado por data, hora e id, como no servidor. */
async function simularAgenda(page: Page) {
  const lista: Comp[] = [
    { id: 1, tipo: "MEDICAO", clienteId: 5, orcamentoId: null, data: "2099-12-24", hora: "14:00", endereco: "Rua das Acácias, 120, Belo Horizonte", observacao: null, situacao: "AGENDADO" },
    { id: 2, tipo: "INSTALACAO", clienteId: 7, orcamentoId: null, data: "2099-12-25", hora: "08:30", endereco: "Av. Brasil, 50", observacao: null, situacao: "AGENDADO" },
    { id: 3, tipo: "MEDICAO", clienteId: 7, orcamentoId: null, data: "2099-12-26", hora: "10:00", endereco: "Rua B, 2", observacao: null, situacao: "CANCELADO" },
  ];
  const estado = { lista, posts: [] as unknown[], puts: [] as unknown[], cancelamentos: 0, proximoId: 10 };
  const dto = (c: Comp, avisos: string[] = []) => ({
    id: c.id,
    tipo: c.tipo,
    cliente: { id: c.clienteId, nome: nomeDe(c.clienteId) },
    orcamento: c.orcamentoId ? { id: c.orcamentoId, numero: "#0144" } : null,
    data: c.data,
    hora: c.hora,
    endereco: c.endereco,
    observacao: c.observacao,
    situacao: c.situacao,
    rotuloDia: null,
    avisos,
  });
  const ordenar = (a: Comp[]) => [...a].sort((x, y) => x.data.localeCompare(y.data) || x.hora.localeCompare(y.hora) || x.id - y.id);

  await page.route("**/api/clientes**", (r) => r.fulfill(respostaOk("Clientes listados.", CLIENTES)));
  await page.route("**/api/orcamentos?**", (r) => r.fulfill(respostaOk("OK", { itens: ORCAMENTOS, pagina: 0, tamanho: 50, total: 1 })));
  await page.route("**/api/orcamentos/144/proposta", (r) => r.fulfill(respostaOk("Proposta encontrada.", propostaFalsa("APROVADO", "2099-12-31"))));
  await page.route("**/api/orcamentos/144/assinatura", (r) => r.fulfill(respostaErro(404, "Proposta ainda não assinada.")));

  await page.route("**/api/agendamentos**", async (rota) => {
    const req = rota.request();
    const url = new URL(req.url());
    const p = url.pathname.replace("/api/agendamentos", "");
    if (p === "" && req.method() === "GET") {
      const orc = url.searchParams.get("orcamentoId");
      const cancelados = url.searchParams.get("incluirCancelados") === "true";
      const base = orc ? lista.filter((c) => c.orcamentoId === Number(orc)) : lista;
      return rota.fulfill(respostaOk("Agenda carregada.", ordenar(base.filter((c) => cancelados || c.situacao === "AGENDADO")).map((c) => dto(c))));
    }
    if (p === "" && req.method() === "POST") {
      const c = req.postDataJSON();
      estado.posts.push(c);
      const conflito = lista.some((x) => x.situacao === "AGENDADO" && x.data === c.data && x.hora === c.hora);
      const novo: Comp = { id: estado.proximoId++, situacao: "AGENDADO", ...c };
      lista.push(novo);
      return rota.fulfill(respostaOk("Compromisso marcado.", dto(novo, conflito ? ["Já existe compromisso neste horário."] : []), 201));
    }
    const m = /^\/(\d+)(\/cancelar)?$/.exec(p);
    if (m && m[2] && req.method() === "POST") {
      const c = lista.find((x) => x.id === Number(m[1]))!;
      c.situacao = "CANCELADO";
      estado.cancelamentos++;
      return rota.fulfill(respostaOk("Compromisso cancelado.", dto(c)));
    }
    if (m && req.method() === "PUT") {
      const c = lista.find((x) => x.id === Number(m[1]))!;
      const corpo = req.postDataJSON();
      estado.puts.push(corpo);
      Object.assign(c, corpo);
      return rota.fulfill(respostaOk("Compromisso atualizado.", dto(c)));
    }
    return rota.fulfill(respostaErro(404, "sem rota"));
  });
  return estado;
}

for (const largura of [320, 390, 820, 1280]) {
  test(`agenda em ${largura} px: ver, marcar, conflito, editar, cancelar, cancelados e orçamento sem rolagem horizontal`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await simularSessao(page);
    const api = await simularAgenda(page);
    await entrarEAbrirModulo(page, /^Agenda/, "Agenda");

    // CA-1: ordem por data e hora, sem cancelados
    const itens = page.getByRole("listitem");
    await expect(itens).toHaveCount(2);
    await expect(itens.nth(0)).toContainText("24/12/2099, 14:00");
    await expect(itens.nth(0)).toContainText("Medição");
    await expect(itens.nth(1)).toContainText("25/12/2099, 08:30");
    await expect(itens.nth(1)).toContainText("Instalação");
    await conferirSemRolagemHorizontal(page);

    // CA-2: marcar com endereço do cadastro e validação
    await page.getByRole("button", { name: "+ Novo compromisso" }).click();
    await page.getByRole("button", { name: "Salvar" }).click();
    await expect(page.getByText("Informe o cliente.")).toBeVisible();
    await expect(page.getByText("Informe a data.")).toBeVisible();
    await conferirSemRolagemHorizontal(page);
    await page.getByLabel("Cliente", { exact: true }).selectOption({ label: "Ana Paula Lima" });
    await expect(page.getByLabel("Endereço")).toHaveValue("Rua das Acácias, 120, Belo Horizonte");
    await page.getByLabel("Data").fill("2099-12-24");
    await page.getByLabel("Hora").fill("14:00");
    await page.getByLabel("Orçamento (opcional)").selectOption("144");
    await conferirSemRolagemHorizontal(page);
    await page.getByRole("button", { name: "Salvar" }).click();
    await expect(page.getByText("Compromisso marcado.")).toBeVisible();
    await expect(page.getByText("Já existe compromisso neste horário.")).toBeVisible();
    expect(api.posts[0]).toMatchObject({ tipo: "MEDICAO", clienteId: 5, orcamentoId: 144, data: "2099-12-24", hora: "14:00" });
    await expect(itens).toHaveCount(3);
    await conferirSemRolagemHorizontal(page);

    // CA-3: editar a hora e ver a ordem
    await itens.nth(1).getByRole("button", { name: "Editar" }).click();
    await page.getByLabel("Hora").fill("08:00");
    await page.getByRole("button", { name: "Salvar" }).click();
    await expect(page.getByText("Compromisso atualizado.")).toBeVisible();
    expect(api.puts).toHaveLength(1);
    await expect(itens.nth(0)).toContainText("24/12/2099, 08:00");
    await conferirSemRolagemHorizontal(page);

    // CA-3: cancelar com confirmação
    await itens.nth(2).getByRole("button", { name: "Cancelar compromisso" }).click();
    expect(api.cancelamentos).toBe(0);
    await conferirSemRolagemHorizontal(page);
    await page.getByRole("alertdialog").getByRole("button", { name: "Cancelar compromisso" }).click();
    await expect(page.getByText("Compromisso cancelado.")).toBeVisible();
    expect(api.cancelamentos).toBe(1);
    await expect(itens).toHaveCount(2);

    // FR-001: mostrar cancelados
    await page.getByLabel("Mostrar cancelados").check();
    await expect(itens).toHaveCount(4);
    await expect(page.getByText("Cancelado", { exact: true })).toHaveCount(2);
    await conferirSemRolagemHorizontal(page);

    // CA-5: o orçamento mostra a data marcada
    await page.goto("/sistema/orcamentos/144/proposta");
    const bloco = page.getByRole("region", { name: "Compromissos do orçamento" });
    await expect(bloco).toBeVisible();
    await expect(bloco).toContainText("Medição: 24/12/2099, 08:00");
    await conferirSemRolagemHorizontal(page);
  });
}

test("sem compromissos mostra a mensagem do estado vazio", async ({ page }) => {
  await simularSessao(page);
  await page.route("**/api/agendamentos**", (r) => r.fulfill(respostaOk("Agenda carregada.", [])));
  await page.route("**/api/clientes**", (r) => r.fulfill(respostaOk("Clientes listados.", CLIENTES)));
  await entrarEAbrirModulo(page, /^Agenda/, "Agenda");
  await expect(page.getByText("Nenhum compromisso marcado.")).toBeVisible();
  await expect(page.getByRole("button", { name: "+ Novo compromisso" })).toBeVisible();
});
