import { defineConfig } from "@playwright/test";

const porta = Number(process.env.PW_PORTA ?? 3217);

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
  webServer: {
    command: `npm run start -- -p ${porta}`,
    url: `http://localhost:${porta}`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
