import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it } from "vitest";
import { NOME_BANCO_CHAVE } from "@/lib/offline/cifra";
import { aguardarGravacoes, gravarItem, lerItem, limparBaseLocal, prepararBaseLocal, reiniciarBaseLocalParaTeste } from "@/lib/offline/db";
import { limparTudoDoAparelho } from "@/lib/privacidade/local";

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});

function bancos(): Promise<string[]> {
  return indexedDB.databases().then((l) => l.map((d) => d.name ?? ""));
}

/** Abre o app de novo: a memória é descartada, o que está no IndexedDB continua (como ao recarregar a página). */
async function reabrirApp() {
  await aguardarGravacoes();
  await reiniciarBaseLocalParaTeste();
}

describe("limpeza da base local logo ao abrir o app (HU-32, FR-017)", () => {
  it("apaga a base e a chave mesmo quando o banco ainda não foi aberto nesta carga da página", async () => {
    await prepararBaseLocal();
    gravarItem("clientes", "1", { id: 1, nome: "Maria Exemplo" });
    await reabrirApp();

    await limparTudoDoAparelho();

    await prepararBaseLocal();
    expect(lerItem("clientes", "1")).toBeNull();
    expect(await bancos()).not.toContain(NOME_BANCO_CHAVE);
  });

  it("a limpeza direta também esvazia o que estava guardado antes da carga", async () => {
    await prepararBaseLocal();
    gravarItem("clientes", "2", { id: 2, nome: "João Exemplo" });
    await reabrirApp();

    await limparBaseLocal();

    await prepararBaseLocal();
    expect(lerItem("clientes", "2")).toBeNull();
  });
});
