import { expect, test, type Page } from "@playwright/test";
import { simularInicioVazio } from "./apoio";

test.beforeEach(({ page }) => simularInicioVazio(page));

type Cenario = {
  logado: boolean;
  provisoria?: boolean;
  respostaLogin?: { status: number; corpo: unknown };
};

const usuario = { id: 1, nome: "Ana Souza", email: "ana@exemplo.com.br", perfil: "ADMIN" };

function dto(provisoria: boolean) {
  return {
    sucesso: true,
    mensagem: "Login realizado.",
    dados: {
      tokenAcesso: "token-falso",
      expiraEm: new Date(Date.now() + 15 * 60_000).toISOString(),
      senhaProvisoria: provisoria,
      usuario,
    },
  };
}

/** API falsa: nenhuma chamada sai do navegador para a API real. */
async function simularApi(page: Page, c: Cenario) {
  const chamadas: string[] = [];
  await page.route("**/api/auth/**", async (rota) => {
    const caminho = new URL(rota.request().url()).pathname;
    chamadas.push(caminho);
    if (caminho.endsWith("/login")) {
      const r = c.respostaLogin ?? { status: 200, corpo: dto(!!c.provisoria) };
      if (r.status === 200) c.logado = true;
      return rota.fulfill({ status: r.status, json: r.corpo });
    }
    if (caminho.endsWith("/renovar")) {
      return c.logado
        ? rota.fulfill({ status: 200, json: dto(!!c.provisoria) })
        : rota.fulfill({ status: 401, json: { sucesso: false, mensagem: "Sessão expirada. Entre novamente." } });
    }
    if (caminho.endsWith("/sair")) {
      c.logado = false;
      return rota.fulfill({ status: 200, json: { sucesso: true, mensagem: "Sessão encerrada." } });
    }
    return rota.fulfill({ status: 404, json: {} });
  });
  return chamadas;
}

async function preencher(page: Page, email = "ana@exemplo.com.br", senha = "segredo123") {
  await page.getByLabel("E-mail", { exact: true }).fill(email);
  await page.getByLabel("Senha", { exact: true }).fill(senha);
  await page.getByRole("button", { name: "Entrar" }).click();
}

test("login com sucesso leva ao Início e sair volta ao login sem reabrir com Voltar (CA-1, CA-7)", async ({ page }) => {
  await simularApi(page, { logado: false });
  await page.goto("/sistema");
  await preencher(page);
  await expect(page.getByRole("heading", { name: "Olá, Ana" })).toBeVisible();

  await page.getByRole("button", { name: "Conta" }).click();
  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("av_perfil"))).toBeNull();

  await page.goBack().catch(() => {});
  await page.goto("/sistema");
  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();
});

test("credencial inválida mostra a mesma mensagem (CA-2)", async ({ page }) => {
  await simularApi(page, {
    logado: false,
    respostaLogin: { status: 401, corpo: { sucesso: false, mensagem: "E-mail ou senha inválidos." } },
  });
  await page.goto("/sistema");
  await preencher(page);
  await expect(page.locator(".erro")).toHaveText("E-mail ou senha inválidos.");
});

test("e-mail inválido não chama a API (CA-3)", async ({ page }) => {
  const chamadas = await simularApi(page, { logado: false });
  await page.goto("/sistema");
  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();
  const antes = chamadas.filter((c) => c.endsWith("/login")).length;
  await preencher(page, "sem-arroba");
  await expect(page.locator(".erro")).toHaveText("Informe um e-mail válido.");
  expect(chamadas.filter((c) => c.endsWith("/login")).length).toBe(antes);
});

test("usuário desativado (CA-4)", async ({ page }) => {
  await simularApi(page, {
    logado: false,
    respostaLogin: { status: 403, corpo: { sucesso: false, mensagem: "x" } },
  });
  await page.goto("/sistema");
  await preencher(page);
  await expect(page.locator(".erro")).toHaveText("Usuário desativado. Fale com um administrador.");
});

test("senha provisória leva à troca de senha (CA-5)", async ({ page }) => {
  await simularApi(page, { logado: false, provisoria: true });
  await page.goto("/sistema");
  await preencher(page);
  await expect(page).toHaveURL(/\/sistema\/trocar-senha$/);
  await expect(page.getByRole("heading", { name: "Crie sua nova senha" })).toBeVisible();
  await page.goto("/sistema");
  await expect(page).toHaveURL(/\/sistema\/trocar-senha$/);
});

test("Mostrar e Ocultar a senha (CA-6) e bloqueio com tempo restante", async ({ page }) => {
  await simularApi(page, {
    logado: false,
    respostaLogin: {
      status: 429,
      corpo: { sucesso: false, mensagem: "x", dados: { bloqueadoAte: new Date(Date.now() + 14 * 60_000).toISOString() } },
    },
  });
  await page.goto("/sistema");
  await page.getByLabel("Senha", { exact: true }).fill("abc");
  await page.getByRole("button", { name: "Mostrar senha" }).click();
  await expect(page.getByLabel("Senha", { exact: true })).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Ocultar senha" }).click();
  await expect(page.getByLabel("Senha", { exact: true })).toHaveAttribute("type", "password");
  await preencher(page);
  await expect(page.locator(".erro")).toHaveText(/Muitas tentativas\. Tente novamente em 1[45] minutos\./);
});

test("Voltar ao site e Esqueci minha senha (CA-8)", async ({ page }) => {
  await simularApi(page, { logado: false });
  await page.goto("/sistema");
  await page.getByRole("link", { name: "Esqueci minha senha" }).click();
  await expect(page).toHaveURL(/\/sistema\/recuperar-senha$/);
  await expect(page.getByRole("heading", { name: "Recuperar senha" })).toBeVisible();
  await page.getByRole("link", { name: /Voltar para o login/ }).click();
  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();
  await page.getByRole("link", { name: /Voltar ao site/ }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("sessão guardada: sem rede para renovar, o app segue aberto com aviso", async ({ page }) => {
  await simularApi(page, { logado: false });
  await page.goto("/sistema");
  await preencher(page);
  await expect(page.getByRole("heading", { name: "Olá, Ana" })).toBeVisible();
  await page.unroute("**/api/auth/**");
  await page.route("**/api/auth/**", (r) => r.abort("internetdisconnected"));
  await page.reload();
  await expect(page.getByRole("heading", { name: "Olá, Ana" })).toBeVisible();
  await expect(page.getByText("Sem conexão. Você segue com a sessão guardada neste aparelho.")).toBeVisible();
});

for (const largura of [320, 390, 820, 1280]) {
  test(`sem rolagem horizontal em ${largura}px (SC-003)`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await simularApi(page, { logado: false });
    await page.goto("/sistema");
    await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();
    const medidas = await page.evaluate(() => ({
      doc: document.documentElement.scrollWidth,
      corpo: document.body.scrollWidth,
      janela: window.innerWidth,
    }));
    expect(medidas.doc).toBeLessThanOrEqual(medidas.janela);
    expect(medidas.corpo).toBeLessThanOrEqual(medidas.janela);
    await page.screenshot({ path: `test-results/login-${largura}.png`, fullPage: true });
    await preencher(page);
    await expect(page.getByRole("heading", { name: "Olá, Ana" })).toBeVisible();
    await page.getByRole("button", { name: "Conta" }).click();
    const depois = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    expect(depois).toBe(true);
  });
}
