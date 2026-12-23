import { beforeEach, describe, expect, it } from "vitest";
import { rascunhosPendentes } from "@/lib/auth/sessao";
import {
  gravarRascunho,
  lerRascunho,
  lerRascunhos,
  novoRascunho,
  removerItemLocal,
} from "@/lib/orcamentos/local";

beforeEach(() => window.localStorage.clear());

const base = { clienteId: 12, clienteNome: "Maria Fernandes", descricao: "Box", percentualInstalacao: "15", validadeDias: "15" };

describe("rascunho local", () => {
  it("cria o rascunho como Rascunho, com identificador local, sem número e com um item", () => {
    const o = novoRascunho({ ...base, item: { materialId: 2, larguraCm: "120,0", alturaCm: "190,0", quantidade: "1" } });
    expect(o.status).toBe("RASCUNHO");
    expect(o.idLocal).toMatch(/^[0-9a-f-]{36}$/);
    expect(o.numeroFormatado).toBeUndefined();
    expect(o.sincronizado).toBe(false);
    expect(o.itens).toHaveLength(1);
    expect(o.itens[0].idLocal).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("grava, lê por identificador local e por identificador do servidor", () => {
    const o = novoRascunho({ ...base, item: { materialId: 2, larguraCm: "", alturaCm: "", quantidade: "1" } });
    gravarRascunho({ ...o, idServidor: 41 });
    expect(lerRascunho(o.idLocal)?.descricao).toBe("Box");
    expect(lerRascunho("41")?.idLocal).toBe(o.idLocal);
    expect(lerRascunho("naoexiste")).toBeNull();
    expect(lerRascunhos()).toHaveLength(1);
  });

  it("mantém a contagem de pendentes para o aviso ao sair", () => {
    const a = novoRascunho({ ...base, item: { materialId: 2, larguraCm: "", alturaCm: "", quantidade: "1" } });
    const b = novoRascunho({ ...base, item: { materialId: 2, larguraCm: "", alturaCm: "", quantidade: "1" } });
    gravarRascunho(a);
    gravarRascunho(b);
    expect(rascunhosPendentes()).toBe(2);
    gravarRascunho({ ...a, sincronizado: true });
    expect(rascunhosPendentes()).toBe(1);
    gravarRascunho({ ...b, sincronizado: true });
    expect(rascunhosPendentes()).toBe(0);
  });

  it("não guarda token nem senha", () => {
    const o = novoRascunho({ ...base, item: { materialId: 2, larguraCm: "1", alturaCm: "1", quantidade: "1" } });
    gravarRascunho(o);
    const bruto = JSON.stringify(Object.fromEntries(Object.entries(window.localStorage)));
    expect(bruto).not.toMatch(/token|senha|jwt/i);
  });

  it("o último item não pode ser removido", () => {
    const o = novoRascunho({ ...base, item: { materialId: 2, larguraCm: "1", alturaCm: "1", quantidade: "1" } });
    expect(removerItemLocal(o, o.itens[0].idLocal).itens).toHaveLength(1);
  });
});
