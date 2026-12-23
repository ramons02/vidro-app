import { test } from "@playwright/test";
import { conferirSemRolagemHorizontal } from "./apoio";
import { abrirProposta } from "./apoio-proposta";

for (const largura of [320, 390, 820]) {
  test(`proposta sem rolagem horizontal em ${largura} px`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await abrirProposta(page);
    await conferirSemRolagemHorizontal(page);
    await page.getByRole("button", { name: "Enviar por WhatsApp" }).click();
    await page.getByRole("button", { name: "Reenviar por WhatsApp" }).waitFor();
    await conferirSemRolagemHorizontal(page);
  });
}
