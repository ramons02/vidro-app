import { expect, test, type Page } from "@playwright/test";

const usuario = { id: 2, nome: "Bia Lima", email: "bia@exemplo.com.br", perfil: "ADMIN" };

type Cenario = {
  logado: boolean;
  provisoria: boolean;
  senhaAtual: string;
  vencida?: boolean;
  corpoTroca?: { status: number; corpo: unknown };
};

function dto(provisoria: boolean) {
  return {
    sucesso: true,
    mensagem: "Login realizado.",
    dados: {
      tokenAcesso: provisoria ? "restrito" : "completo",
      expiraEm: new Date(Date.now() + 15 * 60_000).toISOString(),
      senhaProvisoria: provisoria,
      usuario,
    },
  };
}

/** API falsa com estado: a provisória só vale até a troca. Nenhuma chamada sai para a API real. */
async function simularApi(page: Page, c: Cenario) {
  const chamadas: { caminho: string; corpo: string | null }[] = [];
  await page.route("**/api/auth/**", async (rota) => {
    const req = rota.request();
    const caminho = new URL(req.url()).pathname;
    chamadas.push({ caminho, corpo: req.postData() });
    if (caminho.endsWith("/login")) {
      const { senha } = JSON.parse(req.postData() ?? "{}");
      if (senha !== c.senhaAtual) {
        return rota.fulfill({ status: 401, json: { sucesso: false, mensagem: "E-mail ou senha inválidos." } });
      }
      if (c.provisoria && c.vencida) {
        return rota.fulfill({
          status: 403,
          json: { sucesso: false, mensagem: "Senha provisória vencida. Peça a um administrador para redefinir a senha." },
        });
      }
      c.logado = true;
      return rota.fulfill({ status: 200, json: dto(c.provisoria) });
    }
    if (caminho.endsWith("/renovar")) {
      return c.logado
        ? rota.fulfill({ status: 200, json: dto(c.provisoria) })
        : rota.fulfill({ status: 401, json: { sucesso: false, mensagem: "Sessão expirada. Entre novamente." } });
    }
    if (caminho.endsWith("/trocar-senha")) {
      if (c.corpoTroca) return rota.fulfill({ status: c.corpoTroca.status, json: c.corpoTroca.corpo });
      const { senhaNova } = JSON.parse(req.postData() ?? "{}");
      c.senhaAtual = senhaNova;
      c.provisoria = false;
      return rota.fulfill({
        status: 200,
        json: { ...dto(false), mensagem: "Senha alterada com sucesso." },
      });
    }
    if (caminho.endsWith("/sair")) {
      c.logado = false;
      return rota.fulfill({ status: 200, json: { sucesso: true, mensagem: "Sessão encerrada." } });
    }
    return rota.fulfill({ status: 404, json: {} });
  });
  return chamadas;
}

async function entrar(page: Page, senha: string) {
  await page.getByLabel("E-mail", { exact: true }).fill("bia@exemplo.com.br");
  await page.getByLabel("Senha", { exact: true }).fill(senha);
  await page.getByRole("button", { name: "Entrar" }).click();
}

test("provisória, troca com sucesso e provisória recusada depois (CA-1, CA-4, CA-5)", async ({ page }) => {
  const c: Cenario = { logado: false, provisoria: true, senhaAtual: "Provisoria1" };
  await simularApi(page, c);
  await page.goto("/sistema");
  await entrar(page, "Provisoria1");
  await expect(page).toHaveURL(/\/sistema\/trocar-senha$/);
  await expect(page.getByRole("heading", { name: "Crie sua nova senha" })).toBeVisible();

  const salvar = page.getByRole("button", { name: "Salvar e entrar" });
  await expect(salvar).toBeDisabled();
  await page.getByLabel("Nova senha", { exact: true }).fill("novaSenha9");
  await page.getByLabel("Confirmar nova senha").fill("novaSenha9");
  await expect(salvar).toBeEnabled();
  await salvar.click();

  await expect(page.getByRole("heading", { name: "Olá, Bia" })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Senha alterada com sucesso" })).toBeVisible();
  await expect(page).toHaveURL(/\/sistema$/);

  await page.getByRole("button", { name: "Conta" }).click();
  await page.getByRole("button", { name: "Sair" }).click();
  await entrar(page, "Provisoria1");
  await expect(page.locator(".erro")).toHaveText("E-mail ou senha inválidos.");
  await entrar(page, "novaSenha9");
  await expect(page.getByRole("heading", { name: "Olá, Bia" })).toBeVisible();
});

test("regras ao vivo, Mostrar e Ocultar (CA-2, CA-3, CA-7)", async ({ page }) => {
  await simularApi(page, { logado: false, provisoria: true, senhaAtual: "Provisoria1" });
  await page.goto("/sistema");
  await entrar(page, "Provisoria1");
  const itens = page.locator(".regras li");
  await expect(itens).toHaveCount(4);
  await page.getByLabel("Nova senha", { exact: true }).fill("Provisoria1");
  await expect(itens.nth(2)).not.toHaveClass(/ok/);
  await page.getByLabel("Nova senha", { exact: true }).fill("abcdefg1");
  await expect(itens.nth(0)).toHaveClass(/ok/);
  await expect(itens.nth(1)).toHaveClass(/ok/);
  await expect(itens.nth(2)).toHaveClass(/ok/);
  await expect(itens.nth(3)).not.toHaveClass(/ok/);
  await page.getByRole("button", { name: "Mostrar senha" }).click();
  await expect(page.getByLabel("Nova senha", { exact: true })).toHaveAttribute("type", "text");
  await expect(page.getByLabel("Confirmar nova senha")).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Ocultar senha" }).click();
  await expect(page.getByLabel("Confirmar nova senha")).toHaveAttribute("type", "password");
});

test("Cancelar e sair volta ao login e a provisória segue valendo (CA-6)", async ({ page }) => {
  const c: Cenario = { logado: false, provisoria: true, senhaAtual: "Provisoria1" };
  await simularApi(page, c);
  await page.goto("/sistema");
  await entrar(page, "Provisoria1");
  await page.getByRole("button", { name: /Cancelar e sair/ }).click();
  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("av_perfil"))).toBeNull();
  await entrar(page, "Provisoria1");
  await expect(page).toHaveURL(/\/sistema\/trocar-senha$/);
});

test("provisória vencida: o login recusa e a troca não é oferecida", async ({ page }) => {
  await simularApi(page, { logado: false, provisoria: true, senhaAtual: "Provisoria1", vencida: true });
  await page.goto("/sistema");
  await entrar(page, "Provisoria1");
  await expect(page.locator(".erro")).toHaveText(
    "Senha provisória vencida. Peça a um administrador para redefinir a senha.",
  );
  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();
});

test("erro por campo da API aparece e preserva o digitado", async ({ page }) => {
  await simularApi(page, {
    logado: false,
    provisoria: true,
    senhaAtual: "Provisoria1",
    corpoTroca: {
      status: 400,
      corpo: {
        sucesso: false,
        mensagem: "Corrija os campos indicados.",
        erros: [{ campo: "senhaNova", mensagem: "A nova senha deve ser diferente da senha provisória." }],
      },
    },
  });
  await page.goto("/sistema");
  await entrar(page, "Provisoria1");
  await page.getByLabel("Nova senha", { exact: true }).fill("novaSenha9");
  await page.getByLabel("Confirmar nova senha").fill("novaSenha9");
  await page.getByRole("button", { name: "Salvar e entrar" }).click();
  await expect(page.locator(".erro")).toHaveText("A nova senha deve ser diferente da senha provisória.");
  await expect(page.getByLabel("Nova senha", { exact: true })).toHaveValue("novaSenha9");
});

test("sessão restrita expirada durante a digitação volta ao login (borda)", async ({ page }) => {
  await simularApi(page, {
    logado: false,
    provisoria: true,
    senhaAtual: "Provisoria1",
    corpoTroca: { status: 401, corpo: { sucesso: false, mensagem: "Sessão expirada. Entre novamente." } },
  });
  await page.goto("/sistema");
  await entrar(page, "Provisoria1");
  await page.getByLabel("Nova senha", { exact: true }).fill("novaSenha9");
  await page.getByLabel("Confirmar nova senha").fill("novaSenha9");
  await page.getByRole("button", { name: "Salvar e entrar" }).click();
  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();
  await expect(page.getByText("Sessão expirada. Entre novamente.")).toBeVisible();
});

for (const largura of [320, 390, 820, 1280]) {
  test(`troca de senha sem rolagem horizontal em ${largura}px (SC-003)`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await simularApi(page, { logado: false, provisoria: true, senhaAtual: "Provisoria1" });
    await page.goto("/sistema");
    await entrar(page, "Provisoria1");
    await expect(page.getByRole("heading", { name: "Crie sua nova senha" })).toBeVisible();
    await page.getByLabel("Nova senha", { exact: true }).fill("abc");
    const medidas = await page.evaluate(() => ({
      doc: document.documentElement.scrollWidth,
      corpo: document.body.scrollWidth,
      janela: window.innerWidth,
    }));
    expect(medidas.doc).toBeLessThanOrEqual(medidas.janela);
    expect(medidas.corpo).toBeLessThanOrEqual(medidas.janela);
    await page.screenshot({ path: `test-results/trocar-senha-${largura}.png`, fullPage: true });
  });
}
