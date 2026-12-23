import { expect, test, type Page } from "@playwright/test";
import {
  conferirSemRolagemHorizontal,
  entrarEAbrirModulo,
  respostaErro,
  respostaOk,
  simularSessao,
} from "./apoio";

type Lin = {
  id: number;
  nome: string;
  precoMetro: string;
  trespasseCm: string;
  descontoAlturaCm: string;
  ativo: boolean;
  dataHoraCriacao: string;
  dataHoraAtualizacao: string;
};

type Estado = { linhas: Lin[]; proximoId: number; corpos: unknown[] };

const AGORA = "2026-12-23T10:00:00-03:00";

function linhaPadrao(id: number, nome: string, p: string, t: string, d: string, ativo = true): Lin {
  return { id, nome, precoMetro: p, trespasseCm: t, descontoAlturaCm: d, ativo, dataHoraCriacao: AGORA, dataHoraAtualizacao: AGORA };
}

async function simularLinhas(page: Page, e: Estado) {
  await simularSessao(page);
  await page.route("**/api/linhas-aluminio**", async (rota) => {
    const req = rota.request();
    const caminho = new URL(req.url()).pathname;
    if (req.method() === "GET" && caminho === "/api/linhas-aluminio") {
      return rota.fulfill(respostaOk("Linhas listadas.", e.linhas));
    }
    if (req.method() === "POST" && caminho === "/api/linhas-aluminio") {
      const b = JSON.parse(req.postData() ?? "{}");
      e.corpos.push(b);
      if (e.linhas.some((l) => l.nome.toLowerCase() === String(b.nome).toLowerCase())) {
        return rota.fulfill(respostaErro(422, "Já existe uma linha com esse nome.", [{ campo: "nome", mensagem: "Já existe uma linha com esse nome." }]));
      }
      const nova = { ...linhaPadrao(e.proximoId++, b.nome, b.precoMetro, b.trespasseCm, b.descontoAlturaCm) };
      e.linhas.push(nova);
      return rota.fulfill(respostaOk("Linha cadastrada.", nova, 201));
    }
    const m = caminho.match(/^\/api\/linhas-aluminio\/(\d+)(\/toggle-status)?$/);
    const linha = m && e.linhas.find((x) => x.id === Number(m[1]));
    if (!m || !linha) return rota.fulfill(respostaErro(404, "Linha não encontrada."));
    if (req.method() === "PUT") {
      const b = JSON.parse(req.postData() ?? "{}");
      e.corpos.push(b);
      Object.assign(linha, b);
      return rota.fulfill(respostaOk("Linha atualizada.", linha));
    }
    if (req.method() === "PATCH" && m[2]) {
      linha.ativo = !linha.ativo;
      return rota.fulfill(respostaOk(linha.ativo ? "Linha reativada." : "Linha inativada.", linha));
    }
    return rota.fulfill(respostaErro(405, "Método não permitido."));
  });
}

const abrir = (page: Page) => entrarEAbrirModulo(page, /Linhas de alumínio/, "Linhas de alumínio");
const cartao = (page: Page, nome: string) => page.getByRole("article", { name: nome });

test("lista vazia, cadastra com vírgula, edita o desconto, inativa e reativa (CA-1 a CA-5)", async ({ page }) => {
  const estado: Estado = { linhas: [], proximoId: 1, corpos: [] };
  await simularLinhas(page, estado);
  await abrir(page);
  await expect(page.getByText("Nenhuma linha cadastrada. Toque em Nova linha para começar.")).toBeVisible();

  await page.getByRole("button", { name: "+ Nova linha" }).click();
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Informe o nome da linha.")).toBeVisible();
  await page.getByLabel("Nome da linha").fill("Suprema 25");
  await page.getByLabel("Preço por metro (R$)").fill("38");
  await page.getByLabel("Trespasse entre folhas (cm)").fill("-3");
  await page.getByLabel("Desconto na altura da folha (cm)").fill("4,55");
  await expect(page.getByLabel("Desconto na altura da folha (cm)")).toHaveValue("4,5");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("O trespasse não pode ser negativo.")).toBeVisible();
  await page.getByLabel("Trespasse entre folhas (cm)").fill("3");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(cartao(page, "Suprema 25")).toContainText("R$ 38,00");
  await expect(cartao(page, "Suprema 25")).toContainText("3,0 cm");
  await expect(cartao(page, "Suprema 25")).toContainText("4,5 cm");
  expect(estado.corpos[0]).toEqual({ nome: "Suprema 25", precoMetro: "38.00", trespasseCm: "3.0", descontoAlturaCm: "4.5" });

  await page.getByRole("button", { name: "Editar Suprema 25" }).click();
  await page.getByLabel("Desconto na altura da folha (cm)").fill("4");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(cartao(page, "Suprema 25")).toContainText("4,0 cm");

  await page.getByRole("button", { name: "Remover Suprema 25" }).click();
  await expect(
    page.getByText("Esta linha pode estar em uso. Para não perder orçamentos e tipologias, ela será inativada em vez de excluída."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Inativar" }).click();
  await expect(cartao(page, "Suprema 25")).toHaveCount(0);
  await page.getByLabel("Mostrar inativas").check();
  await expect(cartao(page, "Suprema 25")).toContainText("Inativa");
  await page.getByRole("button", { name: "Reativar Suprema 25" }).click();
  await expect(cartao(page, "Suprema 25")).not.toContainText("Inativa");
  expect(estado.linhas[0].ativo).toBe(true);
});

test("nome repetido de linha inativa sugere reativar", async ({ page }) => {
  const estado: Estado = {
    proximoId: 5,
    corpos: [],
    linhas: [linhaPadrao(1, "Gold 30", "40.00", "3.0", "4.0"), linhaPadrao(2, "Antiga 20", "30.00", "2.0", "3.0", false)],
  };
  await simularLinhas(page, estado);
  await abrir(page);
  await page.getByRole("button", { name: "+ Nova linha" }).click();
  await page.getByLabel("Nome da linha").fill("antiga 20");
  await page.getByLabel("Preço por metro (R$)").fill("31");
  await page.getByLabel("Trespasse entre folhas (cm)").fill("2");
  await page.getByLabel("Desconto na altura da folha (cm)").fill("3");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText(/Já existe uma linha com esse nome\. Ela está inativa/)).toBeVisible();
});

test("sem conexão avisa para alterar as linhas", async ({ page, context }) => {
  const estado: Estado = { proximoId: 5, corpos: [], linhas: [linhaPadrao(1, "Gold 30", "40.00", "3.0", "4.0")] };
  await simularLinhas(page, estado);
  await abrir(page);
  await expect(cartao(page, "Gold 30")).toBeVisible();
  await context.setOffline(true);
  await page.getByRole("button", { name: "Remover Gold 30" }).click();
  await page.getByRole("button", { name: "Inativar" }).click();
  await expect(page.getByText("Sem conexão. Conecte-se para alterar as linhas.").first()).toBeVisible();
  await context.setOffline(false);
});

for (const largura of [320, 390, 820]) {
  test(`linhas sem rolagem horizontal em ${largura}px (FR-013)`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    const estado: Estado = {
      proximoId: 5,
      corpos: [],
      linhas: [
        linhaPadrao(1, "Linha 32 Pesada com um nome bastante comprido para testar a quebra de linha", "99999.99", "99.9", "99.9"),
        linhaPadrao(2, "Suprema 25", "38.00", "3.0", "4.0"),
        linhaPadrao(3, "Antiga 20", "30.00", "2.0", "3.0", false),
      ],
    };
    await simularLinhas(page, estado);
    await abrir(page);
    await conferirSemRolagemHorizontal(page);
    await page.screenshot({ path: `test-results/linhas-${largura}.png`, fullPage: true });
    await page.getByRole("button", { name: "+ Nova linha" }).click();
    await conferirSemRolagemHorizontal(page);
    await page.screenshot({ path: `test-results/linhas-form-${largura}.png`, fullPage: true });
    await page.getByRole("button", { name: "Cancelar" }).click();
    await page.getByLabel("Mostrar inativas").check();
    await page.getByRole("button", { name: /Remover Suprema/ }).click();
    await conferirSemRolagemHorizontal(page);
  });
}
