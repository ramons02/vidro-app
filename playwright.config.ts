import { defineConfig } from "@playwright/test";

const porta = Number(process.env.PW_PORTA ?? 3217);
// O site com contatos de exemplo roda na porta seguinte (veja webServer).
export const PORTA_COM_CONTATOS = porta + 1;

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  reporter: "list",
  use: {
    baseURL: `http://localhost:${porta}`,
    // Usa o Edge instalado; em CI sem Edge, defina PW_CANAL=chromium.
    channel: process.env.PW_CANAL ?? "msedge",
    // O service worker só roda nos testes offline, que o ligam; nos demais o comportamento segue como antes.
    serviceWorkers: "block",
  },
  webServer: [
    {
      command: `npm run start -- -p ${porta}`,
      url: `http://localhost:${porta}`,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      // Segundo servidor, só para o site institucional (HU-24): contatos fictícios e longos nas variáveis SITE_*.
      command: `npm run start -- -p ${porta + 1}`,
      url: `http://localhost:${porta + 1}`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        SITE_WHATSAPP: "31900000000",
        SITE_TELEFONE: "3133334444",
        SITE_EMAIL: "atendimento.muito.longo.da.vidracaria.exemplo.para.teste@dominio-muito-longo-de-exemplo.com.br",
        SITE_ENDERECO:
          "Avenida Exemplo Com Nome Muito Longo De Rua Para Testar Quebra De Linha, 12345, Bairro Exemplo Distante, Cidade Exemplo Grande",
        SITE_INSTAGRAM: "https://www.instagram.com/exemplo",
        SITE_FACEBOOK: "https://www.facebook.com/exemplo",
      },
    },
  ],
});
