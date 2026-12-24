import { IDBFactory, IDBObjectStore } from "fake-indexeddb";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  ARMAZENS,
  aguardarGravacoes,
  dispositivoId,
  espacoEsgotado,
  gravarItem,
  lerItem,
  limparBaseLocal,
  prepararBaseLocal,
  reiniciarBaseLocalParaTeste,
} from "@/lib/offline/db";

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});

async function reabrir() {
  await aguardarGravacoes();
  await reiniciarBaseLocalParaTeste();
  await prepararBaseLocal();
}

describe("base local (IndexedDB)", () => {
  it("cria o banco vidro-offline com todos os armazéns do modelo de dados", async () => {
    await prepararBaseLocal();
    const abrir = indexedDB.open("vidro-offline");
    const banco = await new Promise<IDBDatabase>((ok) => (abrir.onsuccess = () => ok(abrir.result)));
    expect(banco.version).toBe(1);
    for (const nome of ["meta", "clientes", "materiais", "linhas", "tipologias", "orcamentos", "fila", "descartadas", "resumoInicio"]) {
      expect([...banco.objectStoreNames]).toContain(nome);
    }
    expect([...banco.objectStoreNames].sort()).toEqual([...ARMAZENS].sort());
    banco.close();
  });

  it("grava e lê a base, e os dados sobrevivem a reabrir o app", async () => {
    await prepararBaseLocal();
    gravarItem("materiais", "lista", { materiais: [{ id: 1, nome: "Vidro" }], atualizadoEm: "2026-12-23T10:00:00.000Z" });
    gravarItem("fila", "k1", { chave: "k1", tipo: "CRIAR_CLIENTE" });
    await reabrir();
    expect(lerItem<{ materiais: { nome: string }[] }>("materiais", "lista")?.materiais[0].nome).toBe("Vidro");
    expect(lerItem<{ tipo: string }>("fila", "k1")?.tipo).toBe("CRIAR_CLIENTE");
  });

  it("quem lê recebe uma cópia: alterar o resultado não altera a base", async () => {
    await prepararBaseLocal();
    gravarItem("orcamentos", "lista", [{ idLocal: "a" }]);
    const lido = lerItem<{ idLocal: string }[]>("orcamentos", "lista")!;
    lido[0].idLocal = "b";
    expect(lerItem<{ idLocal: string }[]>("orcamentos", "lista")![0].idLocal).toBe("a");
  });

  it("gera o dispositivoId uma vez e o mantém depois de reabrir", async () => {
    await prepararBaseLocal();
    const id = dispositivoId();
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    expect(dispositivoId()).toBe(id);
    await reabrir();
    expect(dispositivoId()).toBe(id);
  });

  it("passa para o banco o que o armazenamento provisório das HUs anteriores tinha", async () => {
    window.localStorage.setItem("vidro-offline:clientes", JSON.stringify({ clientes: [{ id: 1 }], atualizadoEm: "x" }));
    await prepararBaseLocal();
    expect(lerItem<{ clientes: unknown[] }>("clientes", "lista")?.clientes).toHaveLength(1);
    expect(window.localStorage.getItem("vidro-offline:clientes")).toBeNull();
    await reabrir();
    expect(lerItem<{ clientes: unknown[] }>("clientes", "lista")?.clientes).toHaveLength(1);
  });

  it("limpar esvazia todos os armazéns e deixa só a identificação do aparelho (FR-017)", async () => {
    await prepararBaseLocal();
    const id = dispositivoId();
    gravarItem("clientes", "lista", { clientes: [{ id: 1 }] });
    gravarItem("fila", "k1", { chave: "k1" });
    await limparBaseLocal();
    expect(lerItem("clientes", "lista")).toBeNull();
    expect(lerItem("fila", "k1")).toBeNull();
    await reabrir();
    expect(lerItem("clientes", "lista")).toBeNull();
    expect(lerItem("fila", "k1")).toBeNull();
    expect(dispositivoId()).toBe(id);
  });

  it("falta de espaço é sinalizada e o que já está guardado não é apagado", async () => {
    await prepararBaseLocal();
    gravarItem("orcamentos", "lista", [{ idLocal: "a" }]);
    await aguardarGravacoes();
    const put = vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(() => {
      throw new DOMException("cheio", "QuotaExceededError");
    });
    gravarItem("orcamentos", "lista", [{ idLocal: "a" }, { idLocal: "b" }]);
    await aguardarGravacoes();
    expect(espacoEsgotado()).toBe(true);
    put.mockRestore();
    await reiniciarBaseLocalParaTeste();
    await prepararBaseLocal();
    expect(lerItem<unknown[]>("orcamentos", "lista")).toHaveLength(1);
  });

  it("sem IndexedDB segue só em memória, sem falhar", async () => {
    // @ts-expect-error simula navegador sem IndexedDB
    globalThis.indexedDB = undefined;
    await prepararBaseLocal();
    gravarItem("meta", "x", 1);
    expect(lerItem<number>("meta", "x")).toBe(1);
  });
});
