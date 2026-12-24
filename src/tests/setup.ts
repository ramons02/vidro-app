import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";
import { reiniciarConectividadeParaTeste } from "@/lib/offline/conectividade";
import { reiniciarBaseLocalParaTeste } from "@/lib/offline/db";
import { reiniciarSincronizacaoParaTeste } from "@/lib/offline/sincronizacao";

afterEach(async () => {
  cleanup();
  window.localStorage.clear();
  await reiniciarBaseLocalParaTeste();
  reiniciarConectividadeParaTeste();
  reiniciarSincronizacaoParaTeste();
});
