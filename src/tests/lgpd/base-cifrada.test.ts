import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it } from "vitest";
import {
  aguardarGravacoes,
  gravarItem,
  lerItem,
  limparBaseLocal,
  prepararBaseLocal,
  reiniciarBaseLocalParaTeste,
} from "@/lib/offline/db";
import { NOME_BANCO_CHAVE } from "@/lib/offline/cifra";
import { bancosExistentes, despejarBanco } from "./apoioBanco";

const SENTINELA_NOME = "SENTINELA-NOME-ZXQ";
const SENTINELA_FONE = "SENTINELA-FONE-9917";
const SENTINELA_FILA = "SENTINELA-FILA-ENDERECO";

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});

async function reabrir() {
  await aguardarGravacoes();
  await reiniciarBaseLocalParaTeste();
  await prepararBaseLocal();
}

describe("base local cifrada (FR-016, SC-006)", () => {
  it("nenhum dado pessoal fica em claro no IndexedDB, em nenhum armazém", async () => {
    await prepararBaseLocal();
    gravarItem("clientes", "lista", { clientes: [{ id: 1, nome: SENTINELA_NOME, telefone: SENTINELA_FONE }], atualizadoEm: "x" });
    gravarItem("orcamentos", "lista", [{ idLocal: "a", clienteNome: SENTINELA_NOME }]);
    gravarItem("listaOrcamentos", "lista", [{ clienteNome: SENTINELA_NOME }]);
    gravarItem("fila", "k1", { chave: "k1", tipo: "CRIAR_CLIENTE", dados: { endereco: SENTINELA_FILA, nome: SENTINELA_NOME } });
    gravarItem("descartadas", "k2", { dados: { nome: SENTINELA_NOME } });
    gravarItem("resumoInicio", "r", { ultimos: [{ cliente: SENTINELA_NOME }] });
    await aguardarGravacoes();
    const cru = (await despejarBanco("vidro-offline")) + (await despejarBanco(NOME_BANCO_CHAVE));
    for (const s of [SENTINELA_NOME, SENTINELA_FONE, SENTINELA_FILA]) expect(cru).not.toContain(s);
  });

  it("ida e volta: os dados voltam inteiros depois de reabrir o app", async () => {
    await prepararBaseLocal();
    gravarItem("clientes", "lista", { clientes: [{ id: 1, nome: SENTINELA_NOME }], atualizadoEm: "x" });
    gravarItem("fila", "k1", { chave: "k1", dados: { endereco: SENTINELA_FILA } });
    await reabrir();
    expect(lerItem<{ clientes: { nome: string }[] }>("clientes", "lista")?.clientes[0].nome).toBe(SENTINELA_NOME);
    expect(lerItem<{ dados: { endereco: string } }>("fila", "k1")?.dados.endereco).toBe(SENTINELA_FILA);
  });

  it("a chave é do WebCrypto e não é extraível", async () => {
    await prepararBaseLocal();
    gravarItem("clientes", "lista", { clientes: [], atualizadoEm: "x" });
    await aguardarGravacoes();
    const banco = await new Promise<IDBDatabase>((ok) => {
      const r = indexedDB.open(NOME_BANCO_CHAVE);
      r.onsuccess = () => ok(r.result);
    });
    const chave = await new Promise<CryptoKey>((ok) => {
      const q = banco.transaction("chave").objectStore("chave").get("atual");
      q.onsuccess = () => ok(q.result);
    });
    banco.close();
    expect(chave.extractable).toBe(false);
    expect(chave.algorithm.name).toBe("AES-GCM");
    await expect(crypto.subtle.exportKey("raw", chave)).rejects.toBeTruthy();
  });

  it("dados que não são pessoais seguem legíveis (materiais, linhas, meta)", async () => {
    await prepararBaseLocal();
    gravarItem("materiais", "lista", { materiais: [{ nome: "Vidro temperado" }] });
    await aguardarGravacoes();
    expect(await despejarBanco("vidro-offline")).toContain("Vidro temperado");
  });

  it("a mesma informação gravada duas vezes gera textos cifrados diferentes (IV por gravação)", async () => {
    await prepararBaseLocal();
    gravarItem("fila", "a", { nome: SENTINELA_NOME });
    gravarItem("fila", "b", { nome: SENTINELA_NOME });
    await aguardarGravacoes();
    const cru = await despejarBanco("vidro-offline");
    const linhas = cru.split("\n").filter((l) => l.includes("iv="));
    expect(new Set(linhas).size).toBeGreaterThan(0);
    const [a, b] = cru.split("|").filter((p) => p.startsWith("dados="));
    expect(a).not.toBe(b);
  });

  it("valor adulterado no banco é descartado sem derrubar o app", async () => {
    await prepararBaseLocal();
    gravarItem("clientes", "lista", { clientes: [{ id: 1, nome: SENTINELA_NOME }], atualizadoEm: "x" });
    await aguardarGravacoes();
    const banco = await new Promise<IDBDatabase>((ok) => {
      const r = indexedDB.open("vidro-offline");
      r.onsuccess = () => ok(r.result);
    });
    const tx = banco.transaction("clientes", "readwrite");
    const q = tx.objectStore("clientes").get("lista");
    await new Promise<void>((ok) => (q.onsuccess = () => ok()));
    const env = q.result as { dados: ArrayBuffer };
    new Uint8Array(env.dados)[0] ^= 0xff;
    tx.objectStore("clientes").put(env, "lista");
    await new Promise((ok) => (tx.oncomplete = ok));
    banco.close();
    await reabrir();
    expect(lerItem("clientes", "lista")).toBeNull();
  });

  it("limpar a base apaga os armazéns e a chave", async () => {
    await prepararBaseLocal();
    gravarItem("clientes", "lista", { clientes: [{ id: 1, nome: SENTINELA_NOME }], atualizadoEm: "x" });
    await aguardarGravacoes();
    expect(await bancosExistentes()).toContain(NOME_BANCO_CHAVE);
    await limparBaseLocal();
    expect(await bancosExistentes()).not.toContain(NOME_BANCO_CHAVE);
    expect(await despejarBanco("vidro-offline")).not.toContain("iv=");
    expect(lerItem("clientes", "lista")).toBeNull();
  });
});

describe("migração da base local existente (D10)", () => {
  async function semearAntigo() {
    const banco = await new Promise<IDBDatabase>((ok) => {
      const r = indexedDB.open("vidro-offline", 1);
      r.onupgradeneeded = () => {
        for (const a of ["meta", "clientes", "materiais", "linhas", "tipologias", "cores", "orcamentos", "listaOrcamentos", "fila", "descartadas", "resumoInicio"]) r.result.createObjectStore(a);
      };
      r.onsuccess = () => ok(r.result);
    });
    const tx = banco.transaction(["clientes", "fila", "materiais"], "readwrite");
    tx.objectStore("clientes").put({ clientes: [{ id: 1, nome: SENTINELA_NOME }], atualizadoEm: "x" }, "lista");
    tx.objectStore("fila").put({ chave: "k1", tipo: "CRIAR_CLIENTE", dados: { nome: SENTINELA_NOME } }, "k1");
    tx.objectStore("materiais").put({ materiais: [{ nome: "Vidro" }] }, "lista");
    await new Promise((ok) => (tx.oncomplete = ok));
    banco.close();
  }

  it("descarta a cópia em claro, preserva a fila e a regrava cifrada", async () => {
    await semearAntigo();
    await prepararBaseLocal();
    expect(lerItem("clientes", "lista")).toBeNull();
    expect(lerItem<{ tipo: string }>("fila", "k1")?.tipo).toBe("CRIAR_CLIENTE");
    expect(lerItem<{ materiais: unknown[] }>("materiais", "lista")?.materiais).toHaveLength(1);
    await aguardarGravacoes();
    expect(await despejarBanco("vidro-offline")).not.toContain(SENTINELA_NOME);
    await reabrir();
    expect(lerItem<{ dados: { nome: string } }>("fila", "k1")?.dados.nome).toBe(SENTINELA_NOME);
  });
});
