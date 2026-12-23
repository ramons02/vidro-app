import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";
import { reiniciarBaseLocalParaTeste } from "@/lib/offline/db";

afterEach(async () => {
  cleanup();
  window.localStorage.clear();
  await reiniciarBaseLocalParaTeste();
});
