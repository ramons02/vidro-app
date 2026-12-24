import { expect, test } from "@playwright/test";
import { SITE_COM_CONTATOS, SITE_SEM_CONTATOS } from "./apoio-site";

test("com contatos: Pedir orçamento no banner e no contato, e cada item com o link certo (FR-011, FR-012)", async ({ page }) => {
  await page.goto(`${SITE_COM_CONTATOS}/`);
  const pedidos = page.getByRole("link", { name: "Pedir orçamento" });
  await expect(pedidos).toHaveCount(2);
  for (let i = 0; i < 2; i++) {
    await expect(pedidos.nth(i)).toHaveAttribute(
      "href",
      "https://wa.me/5531900000000?text=Ol%C3%A1%2C%20gostaria%20de%20pedir%20um%20or%C3%A7amento.",
    );
  }
  const contato = page.locator("#contato");
  await expect(contato.getByRole("heading", { name: "Fale com a gente" })).toBeVisible();
  await expect(contato.locator('a[href="tel:+553133334444"]')).toHaveText(/\(31\) 3333-4444/);
  await expect(contato.locator('a[href="https://wa.me/5531900000000"]')).toHaveText(/\(31\) 90000-0000/);
  await expect(contato.locator('a[href^="mailto:atendimento"]')).toHaveCount(1);
  await expect(contato).toContainText("Avenida Exemplo Com Nome Muito Longo");
  await expect(contato.locator('a[href="https://www.instagram.com/exemplo"]')).toHaveAttribute("rel", "noopener noreferrer");
  await expect(contato.locator('a[href="https://www.facebook.com/exemplo"]')).toHaveAttribute("target", "_blank");
});

test("sem variáveis: sem seção de contato, sem Pedir orçamento e sem link vazio (SC-006)", async ({ page }) => {
  await page.goto(`${SITE_SEM_CONTATOS}/`);
  await expect(page.locator("#contato")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Pedir orçamento" })).toHaveCount(0);
  const hrefs = await page.locator("a").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  for (const h of hrefs) {
    expect(h).toBeTruthy();
    expect(h).not.toMatch(/^(tel:|mailto:|https:\/\/wa\.me)/);
    expect(h).not.toBe("#");
  }
});
