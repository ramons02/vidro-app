import { expect, test, type Page } from "@playwright/test";
import { conferirSemRolagemHorizontal, entrarEAbrirModulo, respostaErro, respostaOk } from "./apoio";
import { simularLista } from "./apoio-lista";

test.setTimeout(90_000);

const ID = 189;

function peca(extra: Record<string, unknown> = {}) {
  return {
    itemId: 901,
    peca: "Folha da esquadria",
    quantidade: 4,
    larguraCm: "47.0",
    alturaCm: "109.0",
    espessuraMm: 8,
    tipoVidro: "Temperado incolor 8mm",
    lapidacao: "RETA",
    furosQuantidade: 0,
    furoDiametroMm: null,
    observacao: null,
    areaM2: "2.0492",
    erro: null,
    descontoVidroLarguraCm: "6.0",
    descontoVidroAlturaCm: "7.0",
    ...extra,
  };
}

/** API falsa do projeto para têmpera: lista, edição de item, folgas, PDF e registro de envios. */
async function simularTempera(page: Page) {
  const estado = {
    pecas: [peca(), peca({ itemId: 902, peca: "Vidro avulso", quantidade: 1, larguraCm: "120.0", alturaCm: "190.0", areaM2: "2.2800", descontoVidroLarguraCm: null, descontoVidroAlturaCm: null })],
    envios: [] as { id: number; canal: string; fornecedor: string; enviadoEm: string }[],
    folgas: 0,
    pdfs: 0,
    puts: [] as unknown[],
  };
  const dto = () => ({
    orcamentoId: ID,
    numero: "#0149",
    cliente: "Carlos Lima",
    grupos: [{ fornecedor: { id: 3, nome: "Vidros BH Têmpera", whatsapp: "(31) 90000-0000" }, pecas: estado.pecas, areaTotalM2: "4.33" }],
    areaTotalM2: "4.33",
    itensForaDaTempera: 1,
    avisos: [],
    podeEnviar: true,
    envios: estado.envios,
  });
  await page.route(`**/api/projeto-tempera/${ID}**`, async (rota) => {
    const req = rota.request();
    const p = new URL(req.url()).pathname.replace(`/api/projeto-tempera/${ID}`, "");
    if (p === "" && req.method() === "GET") return rota.fulfill(respostaOk("Projeto para têmpera calculado.", dto()));
    const item = /^\/itens\/(\d+)$/.exec(p);
    if (item && req.method() === "PUT") {
      const corpo = req.postDataJSON();
      estado.puts.push(corpo);
      estado.pecas = estado.pecas.map((x) => (x.itemId === Number(item[1]) ? { ...x, lapidacao: corpo.lapidacao, furosQuantidade: corpo.furosQuantidade, furoDiametroMm: corpo.furoDiametroMm } : x));
      return rota.fulfill(respostaOk("Dados do vidro salvos.", estado.pecas.find((x) => x.itemId === Number(item[1]))));
    }
    if (p === "/atualizar-folgas") {
      if (estado.envios.length > 0) return rota.fulfill(respostaErro(409, "Há envio registrado; as folgas não podem mais ser atualizadas."));
      estado.folgas++;
      return rota.fulfill(respostaOk("Folgas atualizadas.", dto()));
    }
    if (p === "/pdf") {
      estado.pdfs++;
      return rota.fulfill({ status: 200, contentType: "application/pdf", headers: { "Content-Disposition": 'attachment; filename="tempera-0149.pdf"' }, body: "%PDF-1.4\n%%EOF" });
    }
    if (p === "/envios") {
      const corpo = req.postDataJSON();
      const envio = { id: estado.envios.length + 7, canal: corpo.canal, fornecedor: "Vidros BH Têmpera", enviadoEm: "2026-12-23T10:15:00-03:00" };
      estado.envios.push(envio);
      return rota.fulfill({ status: 201, json: { sucesso: true, mensagem: "Envio registrado.", dados: envio, erros: [] } });
    }
    return rota.fulfill(respostaErro(404, "sem rota"));
  });
  await page.context().route("https://wa.me/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<p>WhatsApp</p>" }));
  return estado;
}

async function abrirAba(page: Page) {
  await entrarEAbrirModulo(page, /^Orçamentos/, "Orçamentos");
  await page.getByRole("link", { name: /#0149/ }).click();
  await expect(page.getByRole("heading", { name: "Relatório", level: 2 })).toBeVisible();
  await page.getByRole("tab", { name: "Projeto p/ têmpera" }).click();
  await expect(page.getByRole("heading", { name: "Projeto para têmpera #0149" })).toBeVisible();
}

for (const largura of [320, 390, 820]) {
  test(`projeto para têmpera em ${largura} px: lista, lapidação, folgas e envio sem rolagem horizontal`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await simularLista(page);
    const api = await simularTempera(page);
    await abrirAba(page);
    await conferirSemRolagemHorizontal(page);
    await expect(page.getByText("47,0 x 109,0 cm")).toBeVisible();
    await expect(page.getByText("Área total: 4,33 m²")).toBeVisible();
    await expect(page.getByText("1 item de vidro não temperado ficou de fora.")).toBeVisible();

    // CA-2: lapidação e furos
    await page.getByRole("button", { name: "Editar lapidação e furos" }).first().click();
    await page.getByLabel("Lapidação", { exact: true }).selectOption("POLIDA");
    await page.getByLabel("Furos", { exact: true }).fill("2");
    await page.getByLabel("Diâmetro dos furos (mm)").fill("12");
    await conferirSemRolagemHorizontal(page);
    await page.getByRole("button", { name: "Salvar" }).click();
    await expect(page.getByText("Dados do vidro salvos.")).toBeVisible();
    await expect(page.getByText("2 furos de 12,0 mm")).toBeVisible();
    expect(api.puts).toEqual([{ lapidacao: "POLIDA", furosQuantidade: 2, furoDiametroMm: "12.0", observacao: null }]);

    // CA-4: folgas
    await page.getByRole("button", { name: "Atualizar folgas da linha" }).click();
    await expect(page.getByText("Folgas atualizadas.")).toBeVisible();
    expect(api.folgas).toBe(1);

    // CA-3: envio por PDF e por WhatsApp
    await page.getByRole("button", { name: "Enviar para a têmpera" }).click();
    await conferirSemRolagemHorizontal(page);
    await page.getByLabel("PDF", { exact: true }).check();
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Enviar", exact: true }).dblclick();
    expect((await download).suggestedFilename()).toBe("tempera-0149.pdf");
    await expect(page.getByText("Envio registrado.")).toBeVisible();
    expect(api.envios).toHaveLength(1);

    await page.getByRole("button", { name: "Enviar para a têmpera" }).click();
    await page.getByLabel("WhatsApp", { exact: true }).check();
    const pop = page.context().waitForEvent("page");
    await page.getByRole("button", { name: "Enviar", exact: true }).click();
    const aba = await pop;
    await aba.waitForURL(/wa\.me\/5531900000000/);
    expect(aba.url()).toContain("text=");
    await expect(page.getByRole("region", { name: "Envios registrados" }).getByRole("listitem")).toHaveCount(2);
    await expect(page.getByRole("button", { name: "Atualizar folgas da linha" })).toBeDisabled();
    await conferirSemRolagemHorizontal(page);
  });
}

test("offline o envio avisa e mantém o que foi digitado", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await simularLista(page);
  await simularTempera(page);
  await abrirAba(page);
  await page.getByRole("button", { name: "Editar lapidação e furos" }).first().click();
  await page.getByLabel("Observação").fill("Furos a 10 cm da borda");
  await context.setOffline(true);
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Sem conexão. Conecte-se para salvar.")).toBeVisible();
  await expect(page.getByLabel("Observação")).toHaveValue("Furos a 10 cm da borda");
  await page.getByRole("button", { name: "Cancelar" }).click();
  await page.getByRole("button", { name: "Enviar para a têmpera" }).click();
  await page.getByRole("button", { name: "Enviar", exact: true }).click();
  await expect(page.getByText("Sem conexão. Conecte-se para enviar.")).toBeVisible();
  await conferirSemRolagemHorizontal(page);
});
