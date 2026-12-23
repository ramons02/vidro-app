import { expect, test, type Page } from "@playwright/test";
import { conferirSemRolagemHorizontal, entrarEAbrirModulo, respostaErro, respostaOk } from "./apoio";
import { simularLista } from "./apoio-lista";

test.setTimeout(90_000);

const ID = 189;
const INSTALADOR = [
  "Separar as barras por perfil (marco, travessa, montante) conforme o plano de corte",
  "Cortar o marco em meia esquadria (45° e 45°)",
  "Cortar travessas e montantes das folhas em corte reto (90°)",
  "Montar o marco com cantoneiras e vedar os cantos",
  "Montar as folhas, rodízios, fecho e escovas de vedação",
  "Instalar o vidro com gaxeta e conferir esquadro e prumo",
  "Fixar no vão, vedar com silicone neutro e testar o deslizamento",
];
const CLIENTE = [
  "Medidas e acabamento conferem com a proposta",
  "Abertura, fechamento e travas funcionando",
  "Vidros sem trincas ou riscos",
  "Local limpo e entulho retirado",
  "Orientações de uso e garantia recebidas",
];

/** API falsa da guia: o progresso e a entrega vivem no estado, como no servidor. */
async function simularGuia(page: Page) {
  const etapas = [
    ...INSTALADOR.map((descricao, i) => ({ id: 100 + i, lista: "INSTALADOR", ordem: i + 1, descricao, concluida: false })),
    ...CLIENTE.map((descricao, i) => ({ id: 200 + i, lista: "CLIENTE", ordem: i + 1, descricao, concluida: false })),
  ];
  const estado = { etapas, entrega: null as null | { assinadoEm: string; usuario: string }, puts: 0, posts: [] as unknown[] };
  const lista = (l: "INSTALADOR" | "CLIENTE", titulo: string) => {
    const es = etapas.filter((e) => e.lista === l);
    return {
      lista: l,
      titulo,
      concluidas: es.filter((e) => e.concluida).length,
      total: es.length,
      etapas: es.map((e) => ({ id: e.id, ordem: e.ordem, descricao: e.descricao, concluida: e.concluida, concluidaEm: e.concluida ? "2026-12-23T09:00:00-03:00" : null })),
    };
  };
  const dto = () => ({
    orcamentoId: ID,
    numero: "#0149",
    cliente: "Carlos Lima",
    tipoGuia: "ESQUADRIA",
    listas: [lista("INSTALADOR", "Guia do instalador: separação, corte e montagem"), lista("CLIENTE", "Guia do cliente: conferência da entrega")],
    podeAssinar: etapas.every((e) => e.concluida) && !estado.entrega,
    entrega: estado.entrega,
  });
  await page.route(`**/api/guia-obra/${ID}**`, async (rota) => {
    const req = rota.request();
    const p = new URL(req.url()).pathname.replace(`/api/guia-obra/${ID}`, "");
    if (p === "" && req.method() === "GET") return rota.fulfill(respostaOk("Guia carregada.", dto()));
    const m = /^\/etapas\/(\d+)$/.exec(p);
    if (m && req.method() === "PUT") {
      if (estado.entrega) return rota.fulfill(respostaErro(409, "A entrega já foi assinada."));
      const e = etapas.find((x) => x.id === Number(m[1]))!;
      e.concluida = req.postDataJSON().concluida;
      estado.puts++;
      return rota.fulfill(respostaOk("Etapa atualizada.", { podeAssinar: dto().podeAssinar }));
    }
    if (p === "/entrega" && req.method() === "POST") {
      if (estado.entrega) return rota.fulfill(respostaErro(409, "A entrega já foi assinada."));
      estado.posts.push(req.postDataJSON());
      estado.entrega = { assinadoEm: "2026-12-23T16:40:00-03:00", usuario: "Ana Souza" };
      return rota.fulfill(respostaOk("Entrega registrada.", estado.entrega, 201));
    }
    return rota.fulfill(respostaErro(404, "sem rota"));
  });
  return estado;
}

async function abrirAba(page: Page) {
  await entrarEAbrirModulo(page, /^Orçamentos/, "Orçamentos");
  await page.getByRole("link", { name: /#0149/ }).click();
  await expect(page.getByRole("heading", { name: "Relatório", level: 2 })).toBeVisible();
  await page.getByRole("tab", { name: "Guia instalador/cliente" }).click();
  await expect(page.getByRole("heading", { name: "Guia da obra #0149" })).toBeVisible();
}

async function desenhar(page: Page) {
  const c = page.getByLabel("Área de assinatura");
  await c.scrollIntoViewIfNeeded();
  const b = (await c.boundingBox())!;
  await page.mouse.move(b.x + b.width * 0.2, b.y + b.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width * 0.5, b.y + b.height * 0.2, { steps: 5 });
  await page.mouse.move(b.x + b.width * 0.8, b.y + b.height * 0.6, { steps: 5 });
  await page.mouse.up();
}

for (const largura of [320, 390, 820]) {
  test(`guia da obra em ${largura} px: marcar, recarregar, assinar e ler sem rolagem horizontal`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await simularLista(page);
    const api = await simularGuia(page);
    await abrirAba(page);
    await conferirSemRolagemHorizontal(page);
    await expect(page.getByText("0 de 7 concluídos")).toBeVisible();
    await expect(page.getByText("0 de 5 concluídos")).toBeVisible();
    await expect(page.getByText("Conclua todas as etapas antes de assinar.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Assinar" })).toBeDisabled();

    // CA-2 e FR-012: marcar três etapas e recarregar
    for (const t of INSTALADOR.slice(0, 3)) await page.getByRole("checkbox", { name: t }).check();
    await expect(page.getByText("3 de 7 concluídos")).toBeVisible();
    await expect.poll(() => api.puts).toBe(3);
    await page.reload();
    await page.getByRole("tab", { name: "Guia instalador/cliente" }).click();
    await expect(page.getByText("3 de 7 concluídos")).toBeVisible();
    await expect(page.getByRole("checkbox", { name: INSTALADOR[0] })).toBeChecked();

    for (const t of [...INSTALADOR.slice(3), ...CLIENTE]) await page.getByRole("checkbox", { name: t }).check();
    await expect(page.getByText("5 de 5 concluídos")).toBeVisible();
    await expect(page.getByText("Conclua todas as etapas antes de assinar.")).toHaveCount(0);
    await conferirSemRolagemHorizontal(page);

    // CA-5: assinatura com confirmação
    await expect(page.getByRole("button", { name: "Assinar" })).toBeDisabled();
    await desenhar(page);
    await page.getByRole("button", { name: "Assinar" }).click();
    await conferirSemRolagemHorizontal(page);
    await page.getByRole("button", { name: "Confirmar entrega" }).click();
    await expect(page.getByText("Entregue em 23/12/2026 16:40")).toBeVisible();
    expect(api.posts).toHaveLength(1);
    expect(String((api.posts[0] as { assinaturaPng: string }).assinaturaPng).length).toBeGreaterThan(100);
    for (const c of await page.getByRole("checkbox").all()) await expect(c).toBeDisabled();
    await conferirSemRolagemHorizontal(page);

    // somente leitura depois de recarregar
    await page.reload();
    await page.getByRole("tab", { name: "Guia instalador/cliente" }).click();
    await expect(page.getByText("Entregue em 23/12/2026 16:40")).toBeVisible();
    await expect(page.getByRole("button", { name: "Assinar" })).toHaveCount(0);
  });
}

test("offline ao marcar avisa e mantém a etapa pendente", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await simularLista(page);
  await simularGuia(page);
  await abrirAba(page);
  await context.setOffline(true);
  await page.getByRole("checkbox", { name: INSTALADOR[0] }).check({ force: true }).catch(() => {});
  await expect(page.getByText("Sem conexão. Conecte-se para marcar etapas.")).toBeVisible();
  await expect(page.getByRole("checkbox", { name: INSTALADOR[0] })).not.toBeChecked();
  await conferirSemRolagemHorizontal(page);
});
