import { expect, test, type Page } from "@playwright/test";

const usuario = { id: 1, nome: "Ana Souza", email: "ana@exemplo.com.br", perfil: "ADMIN" };

type Cenario = { tokenValido: boolean; senha: string };

function dto() {
  return {
    sucesso: true,
    mensagem: "Login realizado.",
    dados: {
      tokenAcesso: "completo",
      expiraEm: new Date(Date.now() + 15 * 60_000).toISOString(),
      senhaProvisoria: false,
      usuario,
    },
  };
}

/** API falsa: o link vale uma vez; depois da redefinição só a senha nova entra. */
async function simularApi(page: Page, c: Cenario) {
  const chamadas: { caminho: string; corpo: string | null }[] = [];
  await page.route("**/api/auth/**", async (rota) => {
    const req = rota.request();
    const caminho = new URL(req.url()).pathname;
    chamadas.push({ caminho, corpo: req.postData() });
    if (caminho.endsWith("/recuperar-senha")) {
      return rota.fulfill({
        status: 200,
        json: { sucesso: true, mensagem: "Se o e-mail estiver cadastrado, você receberá o link em instantes.", dados: null },
      });
    }
    if (caminho.endsWith("/redefinir-senha/validar")) {
      return c.tokenValido
        ? rota.fulfill({ status: 200, json: { sucesso: true, mensagem: "Link válido.", dados: { valido: true } } })
        : rota.fulfill({ status: 410, json: { sucesso: false, mensagem: "Este link não é mais válido. Peça um novo link." } });
    }
    if (caminho.endsWith("/redefinir-senha")) {
      if (!c.tokenValido) {
        return rota.fulfill({ status: 410, json: { sucesso: false, mensagem: "Este link não é mais válido. Peça um novo link." } });
      }
      const { senhaNova } = JSON.parse(req.postData() ?? "{}");
      c.senha = senhaNova;
      c.tokenValido = false;
      return rota.fulfill({
        status: 200,
        json: { sucesso: true, mensagem: "Senha alterada com sucesso. Entre com a nova senha.", dados: null },
      });
    }
    if (caminho.endsWith("/login")) {
      const { senha } = JSON.parse(req.postData() ?? "{}");
      return senha === c.senha
        ? rota.fulfill({ status: 200, json: dto() })
        : rota.fulfill({ status: 401, json: { sucesso: false, mensagem: "E-mail ou senha inválidos." } });
    }
    if (caminho.endsWith("/renovar")) {
      return rota.fulfill({ status: 401, json: { sucesso: false, mensagem: "Sessão expirada. Entre novamente." } });
    }
    return rota.fulfill({ status: 404, json: {} });
  });
  return chamadas;
}

test("pedir o link, abrir o link, redefinir, entrar e link repetido recusado (CA-1 a CA-6)", async ({ page }) => {
  const c: Cenario = { tokenValido: true, senha: "antiga123" };
  const chamadas = await simularApi(page, c);

  await page.goto("/sistema");
  await page.getByRole("link", { name: "Esqueci minha senha" }).click();
  await expect(page.getByRole("heading", { name: "Recuperar senha" })).toBeVisible();

  await page.getByLabel("E-mail", { exact: true }).fill("sem-arroba");
  await page.getByRole("button", { name: "Enviar link" }).click();
  await expect(page.locator(".erro")).toHaveText("Informe um e-mail válido.");
  expect(chamadas.filter((x) => x.caminho.endsWith("/recuperar-senha"))).toHaveLength(0);

  await page.getByLabel("E-mail", { exact: true }).fill("  Ana@Exemplo.com.br ");
  await page.getByRole("button", { name: "Enviar link" }).click();
  await expect(page.getByRole("status")).toHaveText(
    "Se o e-mail estiver cadastrado, você receberá o link em instantes.",
  );
  const pedido = chamadas.find((x) => x.caminho.endsWith("/recuperar-senha"));
  expect(JSON.parse(pedido?.corpo ?? "{}")).toEqual({ email: "ana@exemplo.com.br" });

  await page.goto("/sistema/redefinir-senha?token=tok-abc");
  await expect(page.getByRole("heading", { name: "Definir nova senha" })).toBeVisible();
  await expect(page).toHaveURL(/\/sistema\/redefinir-senha$/);
  const salvar = page.getByRole("button", { name: "Salvar nova senha" });
  await expect(salvar).toBeDisabled();
  await page.getByLabel("Nova senha", { exact: true }).fill("novaSenha9");
  await page.getByLabel("Confirmar nova senha").fill("novaSenha9");
  await expect(page.locator(".regras li.ok")).toHaveCount(3);
  await salvar.click();

  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();
  await expect(page.getByText("Senha alterada com sucesso. Entre com a nova senha.")).toBeVisible();
  const envio = chamadas.find((x) => x.caminho.endsWith("/redefinir-senha"));
  expect(JSON.parse(envio?.corpo ?? "{}")).toMatchObject({ token: "tok-abc", senhaNova: "novaSenha9" });

  await page.getByLabel("E-mail", { exact: true }).fill("ana@exemplo.com.br");
  await page.getByLabel("Senha", { exact: true }).fill("antiga123");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.locator(".erro")).toHaveText("E-mail ou senha inválidos.");
  await page.getByLabel("Senha", { exact: true }).fill("novaSenha9");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: "Olá, Ana" })).toBeVisible();

  await page.goto("/sistema/redefinir-senha?token=tok-abc");
  await expect(page.locator(".erro")).toHaveText("Este link não é mais válido. Peça um novo link.");
});

test("link vencido oferece pedir novo link (CA-5)", async ({ page }) => {
  await simularApi(page, { tokenValido: false, senha: "x" });
  await page.goto("/sistema/redefinir-senha?token=velho");
  await expect(page.locator(".erro")).toHaveText("Este link não é mais válido. Peça um novo link.");
  await page.getByRole("link", { name: "Pedir novo link" }).click();
  await expect(page.getByRole("heading", { name: "Recuperar senha" })).toBeVisible();
});

test("o token não aparece na barra de endereço nem no histórico e a página não envia referência", async ({ page }) => {
  await simularApi(page, { tokenValido: true, senha: "x" });
  await page.goto("/sistema/redefinir-senha?token=segredo-123");
  await expect(page.getByRole("heading", { name: "Definir nova senha" })).toBeVisible();
  expect(page.url()).not.toContain("segredo-123");
  await expect(page.locator('meta[name="referrer"]')).toHaveAttribute("content", "no-referrer");
});

for (const largura of [320, 390, 820, 1280]) {
  test(`recuperação sem rolagem horizontal em ${largura}px (SC-003)`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await simularApi(page, { tokenValido: true, senha: "x" });
    await page.goto("/sistema/recuperar-senha");
    await expect(page.getByRole("heading", { name: "Recuperar senha" })).toBeVisible();
    const cabe = () =>
      page.evaluate(() => ({
        doc: document.documentElement.scrollWidth,
        corpo: document.body.scrollWidth,
        janela: window.innerWidth,
      }));
    let m = await cabe();
    expect(m.doc).toBeLessThanOrEqual(m.janela);
    expect(m.corpo).toBeLessThanOrEqual(m.janela);
    await page.screenshot({ path: `test-results/recuperar-${largura}.png`, fullPage: true });

    await page.goto("/sistema/redefinir-senha?token=abc");
    await expect(page.getByRole("heading", { name: "Definir nova senha" })).toBeVisible();
    await page.getByLabel("Nova senha", { exact: true }).fill("abc");
    m = await cabe();
    expect(m.doc).toBeLessThanOrEqual(m.janela);
    expect(m.corpo).toBeLessThanOrEqual(m.janela);
    await page.screenshot({ path: `test-results/redefinir-${largura}.png`, fullPage: true });
  });
}
