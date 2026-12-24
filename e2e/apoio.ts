import { expect, type Page } from "@playwright/test";

export const EU = { id: 1, nome: "Ana Souza", email: "ana@exemplo.com.br", perfil: "ADMIN" };

/** Sessão falsa: login, renovação e saída. Nenhuma chamada sai para a API real. */
export async function simularSessao(page: Page) {
  let logado = false;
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
      logado = true;
      return rota.fulfill({ status: 200, json: sessao });
    }
    if (caminho.endsWith("/renovar")) {
      return logado
        ? rota.fulfill({ status: 200, json: sessao })
        : rota.fulfill({ status: 401, json: { sucesso: false, mensagem: "Sessão expirada. Entre novamente." } });
    }
    if (caminho.endsWith("/sair")) {
      logado = false;
      return rota.fulfill({ status: 200, json: { sucesso: true, mensagem: "Sessão encerrada." } });
    }
    return rota.fulfill({ status: 404, json: {} });
  });
}

export function respostaOk(mensagem: string, dados: unknown, status = 200) {
  return { status, json: { sucesso: true, mensagem, dados, erros: [] } };
}

export function respostaErro(status: number, mensagem: string, erros: unknown[] = [], dados: unknown = null) {
  return { status, json: { sucesso: false, mensagem, dados, erros } };
}

/** Entra com a conta falsa e abre um módulo pelo menu Mais. */
export async function entrarEAbrirModulo(page: Page, link: RegExp, titulo: string) {
  await page.goto("/sistema");
  await page.getByLabel("E-mail", { exact: true }).fill("ana@exemplo.com.br");
  await page.getByLabel("Senha", { exact: true }).fill("segredo123");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: "Olá, Ana" })).toBeVisible();
  await page.getByRole("link", { name: "Mais" }).click();
  await expect(page.getByRole("heading", { name: "Mais", exact: true, level: 2 })).toBeVisible();
  await page.getByRole("link", { name: link }).click();
  await expect(page.getByRole("heading", { name: titulo, level: 2 })).toBeVisible();
}

/** Sem rolagem horizontal: documento e corpo cabem na janela. */
export async function conferirSemRolagemHorizontal(page: Page) {
  const m = await page.evaluate(() => ({
    doc: document.documentElement.scrollWidth,
    corpo: document.body.scrollWidth,
    janela: window.innerWidth,
  }));
  expect(m.doc).toBeLessThanOrEqual(m.janela);
  expect(m.corpo).toBeLessThanOrEqual(m.janela);
}

/** API falsa do Início (HU-23) para os testes que passam pela tela inicial sem interesse no resumo: tudo zerado. */
export async function simularInicioVazio(page: Page) {
  await page.route("**/api/inicio", (rota) =>
    rota.fulfill(
      respostaOk("Resumo carregado.", {
        usuarioNome: EU.nome,
        mesReferencia: "2026-12",
        indicadores: { aprovadoNoMes: "0.00", orcamentosAbertos: 0, aReceber: "0.00", obrasEmAndamento: 0 },
        ultimosOrcamentos: [],
        proximosCompromissos: [],
        geradoEm: new Date().toISOString(),
      }),
    ),
  );
}
