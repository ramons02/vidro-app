import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as api from "@/lib/auth/api";
import { renderHook } from "@testing-library/react";
import { iniciar, iniciarSessao, reiniciarParaTeste, sair, useSessao } from "@/lib/auth/sessao";
import { gravarCopiaClientes, lerCopiaClientes } from "@/lib/offline/clientes";
import { aguardarGravacoes, gravarItem, lerItem, prepararBaseLocal } from "@/lib/offline/db";
import { NOME_BANCO_CHAVE } from "@/lib/offline/cifra";
import { DIAS_SEM_USO, usoExpirado } from "@/lib/privacidade/local";
import { bancosExistentes, despejarBanco } from "./apoioBanco";

const SENTINELA = "SENTINELA-SAIDA-QWE";
const dto = (id: number): api.LoginDTO => ({
  tokenAcesso: "jwt" + id,
  expiraEm: new Date(Date.now() + 15 * 60000).toISOString(),
  senhaProvisoria: false,
  usuario: { id, nome: "Ana", email: `ana${id}@exemplo.com.br`, perfil: "ADMIN" },
});

const cliente = { id: 1, nome: SENTINELA, telefone: null, email: null, endereco: null, cidade: null, ativo: true, idLocal: null };

beforeEach(async () => {
  vi.restoreAllMocks();
  globalThis.indexedDB = new IDBFactory();
  reiniciarParaTeste();
  vi.spyOn(api, "sair").mockResolvedValue({ ok: true, rede: false });
  vi.spyOn(api, "renovar").mockResolvedValue({ ok: false, tipo: "rede", mensagem: "" } as never);
  await prepararBaseLocal();
});

describe("limpeza total ao sair (FR-017, SC-006)", () => {
  it("apaga IndexedDB, chave, caches do app e localStorage de dados, sem sentinela sobrando", async () => {
    const apagados: string[] = [];
    const caches = {
      keys: async () => ["vidro-telas-v2", "vidro-estaticos-v2", "outro-app"],
      delete: async (n: string) => (apagados.push(n), true),
    };
    vi.stubGlobal("caches", caches);
    iniciarSessao(dto(1));
    gravarCopiaClientes([cliente]);
    gravarItem("fila", "k", { dados: { nome: SENTINELA } });
    window.localStorage.setItem("av_rascunhos_pendentes", "2");
    await aguardarGravacoes();
    await sair();
    expect(lerCopiaClientes()).toBeNull();
    expect(lerItem("fila", "k")).toBeNull();
    expect(apagados.sort()).toEqual(["vidro-estaticos-v2", "vidro-telas-v2"]);
    expect(await bancosExistentes()).not.toContain(NOME_BANCO_CHAVE);
    expect(await despejarBanco("vidro-offline")).not.toContain(SENTINELA);
    const ls = JSON.stringify({ ...window.localStorage });
    expect(ls).not.toContain(SENTINELA);
    expect(window.localStorage.getItem("av_perfil")).toBeNull();
    expect(window.localStorage.getItem("av_rascunhos_pendentes")).toBeNull();
    expect(window.localStorage.getItem("av_ultimo_uso")).toBeNull();
    vi.unstubAllGlobals();
  });

  it("mantém só o aviso de revogação adiada, que não é dado pessoal", async () => {
    vi.spyOn(api, "sair").mockResolvedValue({ ok: false, rede: true });
    iniciarSessao(dto(1));
    await sair();
    expect(window.localStorage.getItem("av_saida_pendente")).toBe("1");
  });
});

describe("troca de usuário (FR-017)", () => {
  it("entrar com outro usuário apaga a base do anterior", async () => {
    iniciarSessao(dto(1));
    gravarCopiaClientes([cliente]);
    await aguardarGravacoes();
    iniciarSessao(dto(2));
    await aguardarGravacoes();
    expect(lerCopiaClientes()).toBeNull();
    expect(await despejarBanco("vidro-offline")).not.toContain("iv=");
  });

  it("o mesmo usuário mantém a base (inclusive a renovação da sessão)", async () => {
    iniciarSessao(dto(1));
    gravarCopiaClientes([cliente]);
    iniciarSessao(dto(1));
    expect(lerCopiaClientes()?.clientes[0].nome).toBe(SENTINELA);
  });
});

describe("30 dias sem uso (FR-017)", () => {
  it("usoExpirado só passa de 30 dias", () => {
    const agora = Date.parse("2026-12-24T12:00:00Z");
    const antes = (d: number) => new Date(agora - d * 86_400_000).toISOString();
    window.localStorage.setItem("av_ultimo_uso", antes(DIAS_SEM_USO - 1));
    expect(usoExpirado(agora)).toBe(false);
    window.localStorage.setItem("av_ultimo_uso", antes(DIAS_SEM_USO + 1));
    expect(usoExpirado(agora)).toBe(true);
    window.localStorage.removeItem("av_ultimo_uso");
    expect(usoExpirado(agora)).toBe(false);
  });

  it("ao abrir depois de 31 dias, apaga a base e o perfil e volta ao login", async () => {
    iniciarSessao(dto(1));
    gravarCopiaClientes([cliente]);
    await aguardarGravacoes();
    reiniciarParaTeste();
    window.localStorage.setItem("av_ultimo_uso", new Date(Date.now() - 31 * 86_400_000).toISOString());
    iniciar();
    await aguardarGravacoes();
    await new Promise((r) => setTimeout(r, 20));
    expect(window.localStorage.getItem("av_perfil")).toBeNull();
    expect(lerCopiaClientes()).toBeNull();
    expect(await despejarBanco("vidro-offline")).not.toContain(SENTINELA);
  });

  it("abrir de novo antes de 30 dias renova a data de uso e mantém tudo", async () => {
    iniciarSessao(dto(1));
    gravarCopiaClientes([cliente]);
    reiniciarParaTeste();
    window.localStorage.setItem("av_ultimo_uso", new Date(Date.now() - 5 * 86_400_000).toISOString());
    iniciar();
    expect(lerCopiaClientes()?.clientes[0].nome).toBe(SENTINELA);
    expect(Date.now() - Date.parse(window.localStorage.getItem("av_ultimo_uso")!)).toBeLessThan(5000);
  });
});

describe("perfil sem e-mail no aparelho (FR-016)", () => {
  it("guarda só id, nome, perfil e senhaProvisoria", () => {
    iniciarSessao(dto(1));
    const guardado = JSON.parse(window.localStorage.getItem("av_perfil")!);
    expect(Object.keys(guardado).sort()).toEqual(["id", "nome", "perfil", "senhaProvisoria"]);
    expect(JSON.stringify({ ...window.localStorage })).not.toContain("@");
  });

  it("reabrir lê o perfil guardado, sem e-mail, e segue autenticado", () => {
    iniciarSessao(dto(1));
    reiniciarParaTeste();
    iniciar();
    const { result } = renderHook(() => useSessao());
    expect(result.current.situacao).toBe("autenticado");
    expect(result.current.perfil?.nome).toBe("Ana");
    expect(result.current.perfil?.email).toBe("");
  });
});
