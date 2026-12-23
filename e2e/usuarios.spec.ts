import { expect, test, type Page } from "@playwright/test";
import { simularInicioVazio } from "./apoio";

test.beforeEach(({ page }) => simularInicioVazio(page));

type Usr = {
  id: number;
  nome: string;
  email: string;
  senha: string;
  ativo: boolean;
  provisoria: boolean;
  vencida?: boolean;
};

type Estado = { logado: boolean; usuarios: Usr[]; proximoId: number; chamadas: string[] };

const EU = { id: 1, nome: "Ana Souza", email: "ana@exemplo.com.br", perfil: "ADMIN" };

function lista(e: Estado) {
  const dto = (u: Usr) => ({
    id: u.id,
    nome: u.nome,
    email: u.email,
    perfil: "ADMIN",
    situacao: !u.ativo ? "DESATIVADO" : u.provisoria ? "AGUARDANDO_PRIMEIRO_ACESSO" : "ATIVO",
    provisoriaVencida: !!u.vencida && u.provisoria,
    voce: u.id === EU.id,
  });
  const eu = e.usuarios.filter((u) => u.id === EU.id).map(dto);
  return [...eu, ...e.usuarios.filter((u) => u.id !== EU.id).map(dto)];
}

function novoEstado(): Estado {
  return {
    logado: false,
    proximoId: 10,
    chamadas: [],
    usuarios: [
      { id: 1, nome: "Ana Souza", email: "ana@exemplo.com.br", senha: "segredo123", ativo: true, provisoria: false },
      { id: 2, nome: "Bia Lima", email: "bia@exemplo.com.br", senha: "x", ativo: true, provisoria: true },
      { id: 3, nome: "Caio Dias", email: "caio@exemplo.com.br", senha: "x", ativo: false, provisoria: false },
      { id: 4, nome: "Duda Reis", email: "duda@exemplo.com.br", senha: "x", ativo: true, provisoria: true, vencida: true },
    ],
  };
}

/** API falsa com estado em memória. Nenhuma chamada sai para a API real. */
async function simularApi(page: Page, e: Estado) {
  await page.route("**/api/auth/**", async (rota) => {
    const caminho = new URL(rota.request().url()).pathname;
    const sessao = {
      sucesso: true,
      mensagem: "ok",
      dados: {
        tokenAcesso: "completo",
        expiraEm: new Date(Date.now() + 15 * 60_000).toISOString(),
        senhaProvisoria: false,
        usuario: EU,
      },
    };
    if (caminho.endsWith("/login")) {
      e.logado = true;
      return rota.fulfill({ status: 200, json: sessao });
    }
    if (caminho.endsWith("/renovar")) {
      return e.logado
        ? rota.fulfill({ status: 200, json: sessao })
        : rota.fulfill({ status: 401, json: { sucesso: false, mensagem: "Sessão expirada. Entre novamente." } });
    }
    if (caminho.endsWith("/sair")) {
      e.logado = false;
      return rota.fulfill({ status: 200, json: { sucesso: true, mensagem: "Sessão encerrada." } });
    }
    return rota.fulfill({ status: 404, json: {} });
  });

  await page.route("**/api/usuarios**", async (rota) => {
    const req = rota.request();
    const caminho = new URL(req.url()).pathname;
    e.chamadas.push(`${req.method()} ${caminho}`);
    const ok = (mensagem: string, dados: unknown, status = 200) =>
      rota.fulfill({ status, json: { sucesso: true, mensagem, dados, erros: [] } });
    const erro = (status: number, mensagem: string, erros: unknown[] = []) =>
      rota.fulfill({ status, json: { sucesso: false, mensagem, dados: null, erros } });

    if (req.method() === "GET" && caminho === "/api/usuarios") return ok("Usuários listados.", lista(e));
    if (req.method() === "POST" && caminho === "/api/usuarios") {
      const c = JSON.parse(req.postData() ?? "{}");
      if (e.usuarios.some((u) => u.email === c.email)) return erro(422, "Já existe um usuário com esse e-mail.");
      const novo: Usr = {
        id: e.proximoId++,
        nome: c.nome,
        email: c.email,
        senha: c.senhaProvisoria,
        ativo: true,
        provisoria: true,
      };
      e.usuarios.push(novo);
      return ok(`Administrador ${novo.nome} criado.`, lista(e).find((u) => u.id === novo.id), 201);
    }
    const m = caminho.match(/^\/api\/usuarios\/(\d+)\/(redefinir-senha|desativar|reativar)$/);
    if (req.method() === "POST" && m) {
      const u = e.usuarios.find((x) => x.id === Number(m[1]));
      if (!u) return erro(404, "Usuário não encontrado.");
      if (u.id === EU.id) {
        return erro(
          422,
          m[2] === "desativar"
            ? "Você não pode desativar a si mesmo."
            : "Para trocar a sua própria senha, use Esqueci minha senha no login.",
        );
      }
      if (m[2] === "redefinir-senha") {
        u.senha = "Ab3dEf7hJk";
        u.provisoria = true;
        u.vencida = false;
        return ok(`Nova senha provisória gerada para ${u.nome}.`, { senhaProvisoria: u.senha });
      }
      u.ativo = m[2] === "reativar";
      return ok(u.ativo ? "Usuário reativado." : "Usuário desativado.", lista(e).find((x) => x.id === u.id));
    }
    return erro(405, "Método não permitido.");
  });
}

async function entrarEAbrirUsuarios(page: Page) {
  await page.goto("/sistema");
  await page.getByLabel("E-mail", { exact: true }).fill("ana@exemplo.com.br");
  await page.getByLabel("Senha", { exact: true }).fill("segredo123");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: "Olá, Ana" })).toBeVisible();
  await page.getByRole("link", { name: "Mais" }).click();
  await expect(page.getByRole("heading", { name: "Mais", exact: true, level: 2 })).toBeVisible();
  await page.getByRole("link", { name: /Usuários/ }).click();
  await expect(page.getByRole("heading", { name: "Usuários", level: 2 })).toBeVisible();
}

const linha = (page: Page, nome: string) => page.locator("li.row", { hasText: nome });

test("lista com situações, você, provisória vencida e sem ações para o próprio usuário (CA-1, CA-8)", async ({ page }) => {
  await simularApi(page, novoEstado());
  await entrarEAbrirUsuarios(page);
  const eu = linha(page, "Ana Souza");
  await expect(eu).toContainText("(você)");
  await expect(eu).toContainText("Administrador");
  await expect(eu.getByRole("button")).toHaveCount(0);
  await expect(linha(page, "Bia Lima")).toContainText("Aguardando 1º acesso");
  await expect(linha(page, "Caio Dias")).toContainText("Desativado");
  await expect(linha(page, "Duda Reis")).toContainText("Provisória vencida");
  await expect(page.locator("li.row").first()).toContainText("Ana Souza");
});

test("criar administrador com Gerar, senha mostrada uma vez e erros (CA-2 a CA-5)", async ({ page }) => {
  const estado = novoEstado();
  await simularApi(page, estado);
  await entrarEAbrirUsuarios(page);
  await page.getByRole("button", { name: "+ Novo administrador" }).click();
  await expect(page.getByLabel("Perfil")).toBeDisabled();

  await page.getByRole("button", { name: "Criar" }).click();
  await expect(page.locator(".erro")).toHaveText("Informe o nome.");
  await page.getByLabel("Nome").fill("Eva Costa");
  await page.getByLabel("E-mail", { exact: true }).fill("bia@exemplo.com.br");
  await page.getByRole("button", { name: "Gerar" }).click();
  const senha = await page.getByLabel("Senha provisória").inputValue();
  expect(senha).toMatch(/^[A-HJ-NP-Za-km-z2-9]{10}$/);
  expect(senha).toMatch(/[A-Za-z]/);
  expect(senha).toMatch(/\d/);
  await page.getByRole("button", { name: "Criar" }).click();
  await expect(page.locator(".erro")).toHaveText("Já existe um usuário com esse e-mail.");

  await page.getByLabel("E-mail", { exact: true }).fill("  Eva@Exemplo.com.br ");
  await page.getByRole("button", { name: "Criar" }).click();
  const aviso = page.getByTestId("aviso-senha");
  await expect(aviso).toContainText("Administrador Eva Costa criado.");
  await expect(aviso).toContainText(senha);
  await expect(aviso).toContainText("Será pedida a troca da senha no primeiro acesso");
  await expect(linha(page, "Eva Costa")).toContainText("Aguardando 1º acesso");
  expect(estado.usuarios.find((u) => u.nome === "Eva Costa")?.email).toBe("eva@exemplo.com.br");

  const guardado = await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }));
  expect(guardado).not.toContain(senha);
  await page.getByRole("button", { name: "Entendi" }).click();
  await expect(aviso).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText(senha);
});

test("redefinir senha mostra a provisória uma vez e a senha some ao navegar (CA-6)", async ({ page }) => {
  await simularApi(page, novoEstado());
  await entrarEAbrirUsuarios(page);
  await linha(page, "Duda Reis").getByRole("button", { name: "Redefinir senha" }).click();
  const aviso = page.getByTestId("aviso-senha");
  await expect(aviso).toContainText("Nova senha provisória gerada para Duda Reis.");
  await expect(aviso).toContainText("Ab3dEf7hJk");
  await expect(linha(page, "Duda Reis")).toContainText("Aguardando 1º acesso");
  await expect(linha(page, "Duda Reis")).not.toContainText("Provisória vencida");
  await page.getByRole("link", { name: "Mais" }).click();
  await page.getByRole("link", { name: /Usuários/ }).click();
  await expect(page.getByRole("heading", { name: "Usuários", level: 2 })).toBeVisible();
  await expect(page.locator("body")).not.toContainText("Ab3dEf7hJk");
});

test("desativar e reativar (CA-7)", async ({ page }) => {
  const estado = novoEstado();
  await simularApi(page, estado);
  await entrarEAbrirUsuarios(page);
  await linha(page, "Bia Lima").getByRole("button", { name: "Desativar" }).click();
  await expect(linha(page, "Bia Lima")).toContainText("Desativado");
  await expect(page.getByRole("status").filter({ hasText: "Usuário desativado" })).toBeVisible();
  expect(estado.usuarios[1].ativo).toBe(false);
  await linha(page, "Bia Lima").getByRole("button", { name: "Reativar" }).click();
  await expect(linha(page, "Bia Lima")).not.toContainText("Desativado");
  expect(estado.usuarios[1].ativo).toBe(true);
});

test("sem conexão avisa e não exibe os dados (FR-014)", async ({ page, context }) => {
  await simularApi(page, novoEstado());
  await entrarEAbrirUsuarios(page);
  await expect(linha(page, "Bia Lima")).toBeVisible();
  await context.setOffline(true);
  await expect(page.getByText("Sem conexão. A gestão de usuários exige conexão.")).toBeVisible();
  await expect(page.getByText("Bia Lima")).toHaveCount(0);
  await context.setOffline(false);
  await expect(linha(page, "Bia Lima")).toBeVisible();
});

for (const largura of [320, 390, 820, 1280]) {
  test(`usuários e Mais sem rolagem horizontal em ${largura}px (SC-003)`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await simularApi(page, novoEstado());
    await entrarEAbrirUsuarios(page);
    const cabe = async () => {
      const m = await page.evaluate(() => ({
        doc: document.documentElement.scrollWidth,
        corpo: document.body.scrollWidth,
        janela: window.innerWidth,
      }));
      expect(m.doc).toBeLessThanOrEqual(m.janela);
      expect(m.corpo).toBeLessThanOrEqual(m.janela);
    };
    // Celular: barra inferior; tablet e desktop: lateral.
    const lateral = page.locator("nav.side");
    const inferior = page.locator("nav.tabbar");
    if (largura < 700) {
      await expect(inferior).toBeVisible();
      await expect(lateral).toBeHidden();
    } else {
      await expect(lateral).toBeVisible();
      await expect(inferior).toBeHidden();
    }
    await cabe();
    await page.screenshot({ path: `test-results/usuarios-${largura}.png`, fullPage: true });

    await page.getByRole("button", { name: "+ Novo administrador" }).click();
    await page.getByLabel("Nome").fill("Eva Costa Com Um Nome Bastante Comprido Para Testar Quebra");
    await page.getByLabel("E-mail", { exact: true }).fill("eva.com.um.endereco.bastante.comprido@exemplo.com.br");
    await page.getByRole("button", { name: "Gerar" }).click();
    await page.getByRole("button", { name: "Criar" }).click();
    await expect(page.getByTestId("aviso-senha")).toBeVisible();
    await cabe();
    await page.screenshot({ path: `test-results/usuarios-aviso-${largura}.png`, fullPage: true });

    await page.getByRole("link", { name: "Mais" }).click();
    await expect(page.getByRole("heading", { name: "Mais", level: 2 })).toBeVisible();
    await cabe();
    await page.screenshot({ path: `test-results/mais-${largura}.png`, fullPage: true });
  });
}
