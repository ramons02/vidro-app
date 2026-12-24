import type { Page } from "@playwright/test";

const porta = Number(process.env.PW_PORTA ?? 3217);

/** Site sem nenhuma variável SITE_* (servidor padrão dos testes). */
export const SITE_SEM_CONTATOS = `http://localhost:${porta}`;
/** Site com contatos fictícios e longos (segundo servidor, veja playwright.config.ts). */
export const SITE_COM_CONTATOS = `http://localhost:${porta + 1}`;

export const LARGURAS = [320, 390, 820, 1280] as const;

/** Termos que sugerem produto para outras empresas (research D5). */
export const TERMOS_PROIBIDOS = [
  "multiempresa",
  "para outras empresas",
  "para a sua empresa",
  "sua vidraçaria",
  "sistema de gestão",
  "software",
  "saas",
  "planos",
  "teste grátis",
  "cadastre sua empresa",
];

/** Sem rolagem horizontal: documento e corpo cabem na janela. */
export async function semRolagemHorizontal(page: Page) {
  return page.evaluate(() => ({
    janela: window.innerWidth,
    documento: document.documentElement.scrollWidth,
    corpo: document.body.scrollWidth,
  }));
}
