import { expect, test, type Page } from "@playwright/test";
import { conferirSemRolagemHorizontal, entrarEAbrirModulo, respostaErro, respostaOk } from "./apoio";
import { simularLista } from "./apoio-lista";

test.setTimeout(90_000);

const ID = 189;

const peca = (nome: string, medidaCm: string, angulo: string) => ({ itemId: 901, peca: nome, medidaCm, angulo });
const rep = (n: number, nome: string, medidaCm: string, angulo: string) => Array.from({ length: n }, () => peca(nome, medidaCm, angulo));

/** API falsa do plano de corte: plano de referência, parâmetros, PDF e registro de envios. */
async function simularCorte(page: Page) {
  const estado = { serra: "0.3", barra: "600.0", envios: [] as { id: number; enviadoEm: string }[], pdfs: 0, puts: [] as unknown[], gets: 0 };
  const dto = () => ({
    orcamentoId: ID,
    numero: "#0149",
    cliente: "Carlos Lima",
    comprimentoBarraCm: estado.barra,
    perdaSerraCm: estado.serra,
    linhasUsadas: [{ linha: "Suprema 25", trespasseCm: "3.0", descontoAlturaCm: "4.0" }],
    totalPerfilMetros: "19.92",
    totalBarras: 5,
    grupos: [
      {
        perfil: "Marco Suprema 25",
        cor: "Branco",
        totalPecas: 4,
        totalMetros: "6.40",
        barras: [
          { numero: 1, usadoCm: "520.6", sobraCm: "79.4", pecas: [...rep(2, "Marco superior/inferior", "200.0", "45° / 45°"), peca("Marco lateral", "120.0", "45° / 45°")] },
          { numero: 2, usadoCm: "120.0", sobraCm: "480.0", pecas: [peca("Marco lateral", "120.0", "45° / 45°")] },
        ],
      },
      { perfil: "Travessa Suprema 25", cor: "Branco", totalPecas: 8, totalMetros: "4.24", barras: [{ numero: 1, usadoCm: "426.1", sobraCm: "173.9", pecas: rep(8, "Travessa", "53.0", "90° / 90°") }] },
      {
        perfil: "Montante Suprema 25",
        cor: "Branco",
        totalPecas: 8,
        totalMetros: "9.28",
        barras: [
          { numero: 1, usadoCm: "581.2", sobraCm: "18.8", pecas: rep(5, "Montante", "116.0", "90° / 90°") },
          { numero: 2, usadoCm: "348.6", sobraCm: "251.4", pecas: rep(3, "Montante", "116.0", "90° / 90°") },
        ],
      },
    ],
    pecasForaDaBarra: [],
    avisos: [],
    podeEnviar: true,
    envios: estado.envios,
  });
  await page.route(`**/api/plano-corte/${ID}**`, async (rota) => {
    const req = rota.request();
    const p = new URL(req.url()).pathname.replace(`/api/plano-corte/${ID}`, "");
    if (p === "" && req.method() === "GET") {
      estado.gets++;
      return rota.fulfill(respostaOk("Plano de corte calculado.", dto()));
    }
    if (p === "/pdf") {
      estado.pdfs++;
      return rota.fulfill({ status: 200, contentType: "application/pdf", headers: { "Content-Disposition": 'attachment; filename="plano-corte-0149.pdf"' }, body: "%PDF-1.4\n%%EOF" });
    }
    if (p === "/envios") {
      const envio = { id: estado.envios.length + 3, enviadoEm: "2026-12-23T10:15:00-03:00" };
      estado.envios.push(envio);
      return rota.fulfill({ status: 201, json: { sucesso: true, mensagem: "Envio registrado.", dados: envio, erros: [] } });
    }
    return rota.fulfill(respostaErro(404, "sem rota"));
  });
  await page.route("**/api/parametros-producao", async (rota) => {
    const corpo = rota.request().postDataJSON();
    estado.puts.push(corpo);
    estado.serra = corpo.perdaSerraCm;
    estado.barra = corpo.comprimentoBarraCm;
    return rota.fulfill(respostaOk("Parâmetros de corte salvos.", corpo));
  });
  return estado;
}

async function abrirAba(page: Page) {
  await entrarEAbrirModulo(page, /^Orçamentos/, "Orçamentos");
  await page.getByRole("link", { name: /#0149/ }).click();
  await expect(page.getByRole("heading", { name: "Relatório", level: 2 })).toBeVisible();
  await page.getByRole("tab", { name: "Plano de corte" }).click();
  await expect(page.getByRole("heading", { name: "Plano de corte #0149" })).toBeVisible();
}

for (const largura of [320, 390, 820]) {
  test(`plano de corte em ${largura} px: barras, ângulos, serra e envio sem rolagem horizontal`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await simularLista(page);
    const api = await simularCorte(page);
    await abrirAba(page);
    await conferirSemRolagemHorizontal(page);

    // CA-1 a CA-4
    await expect(page.getByText("Suprema 25: trespasse 3,0 cm, desconto de altura 4,0 cm")).toBeVisible();
    await expect(page.getByText("Total de perfil: 19,92 m")).toBeVisible();
    await expect(page.getByText("Barras: 5")).toBeVisible();
    const marco = page.getByRole("region", { name: "Marco Suprema 25 Branco" });
    await expect(marco.getByText("Barra 1: usado 520,6 cm, sobra 79,4 cm")).toBeVisible();
    await expect(marco.getByText("45° / 45°").first()).toBeVisible();
    await expect(page.getByRole("region", { name: "Montante Suprema 25 Branco" }).getByText("Barra 2: usado 348,6 cm, sobra 251,4 cm")).toBeVisible();
    // desenho: cores da marca e dentro da largura
    const desenho = page.getByRole("img", { name: "Barra 1: usado 520,6 cm, sobra 79,4 cm" });
    const caixa = await desenho.boundingBox();
    expect(caixa!.x + caixa!.width).toBeLessThanOrEqual(largura);
    expect(await desenho.locator(".corte-uso").first().evaluate((e) => getComputedStyle(e).backgroundColor)).toBe("rgb(16, 0, 114)");
    expect(await desenho.locator(".corte-sobra").evaluate((e) => getComputedStyle(e).backgroundColor)).toBe("rgb(39, 180, 216)");

    // CA-3 e FR-007: muda a serra
    await page.getByLabel("Perda de serra (cm)").fill("0,5");
    await page.getByRole("button", { name: "Salvar parâmetros" }).click();
    await expect(page.getByText("Parâmetros de corte salvos.")).toBeVisible();
    expect(api.puts).toEqual([{ comprimentoBarraCm: "600.0", perdaSerraCm: "0.5" }]);
    await expect.poll(() => api.gets).toBe(2);
    await expect(page.getByLabel("Perda de serra (cm)")).toHaveValue("0,5");

    // CA-5: envio
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Enviar plano de corte" }).dblclick();
    expect((await download).suggestedFilename()).toBe("plano-corte-0149.pdf");
    await expect(page.getByText("Envio registrado.")).toBeVisible();
    expect(api.envios).toHaveLength(1);
    await expect(page.getByRole("region", { name: "Envios registrados" }).getByRole("listitem")).toHaveText(["23/12/2026 10:15"]);
    await conferirSemRolagemHorizontal(page);
  });
}

test("offline o envio avisa e mantém o digitado nos parâmetros", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await simularLista(page);
  await simularCorte(page);
  await abrirAba(page);
  await page.getByLabel("Perda de serra (cm)").fill("0,7");
  await context.setOffline(true);
  await page.getByRole("button", { name: "Salvar parâmetros" }).click();
  await expect(page.getByText("Sem conexão. Conecte-se para salvar.")).toBeVisible();
  await expect(page.getByLabel("Perda de serra (cm)")).toHaveValue("0,7");
  await page.getByRole("button", { name: "Enviar plano de corte" }).click();
  await expect(page.getByText("Sem conexão. Conecte-se para enviar.")).toBeVisible();
  await conferirSemRolagemHorizontal(page);
});
