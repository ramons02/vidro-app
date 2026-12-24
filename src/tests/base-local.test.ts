import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as sessao from "@/lib/auth/sessao";
import { baixarBase } from "@/lib/offline/base";
import { gravarCopiaClientes, lerCopiaClientes } from "@/lib/offline/clientes";
import { lerItem } from "@/lib/offline/db";
import { lerLinhasLocais, lerTipologiasLocais } from "@/lib/tipologias/cache";
import { lerCopia } from "@/lib/calculadora/vidros";
import { lerRascunho, gravarRascunho, novoRascunho } from "@/lib/orcamentos/local";
import { dto } from "./orcamento/apoio";
import { baseVazia, servidorSincronizacao } from "./apoioSincronizacao";

beforeEach(() => {
  vi.spyOn(sessao, "obterToken").mockReturnValue("jwt");
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
});
afterEach(() => vi.restoreAllMocks());

const COMPLETA = baseVazia({
  clientes: [{ id: 1, nome: "Maria Exemplo", telefone: "31900000000", endereco: "Rua Exemplo, 100", cidade: "Cidade Exemplo" }],
  materiais: [{ id: 1, nome: "Vidro temperado incolor 8mm", categoria: "VIDRO", unidade: "M2", preco: "380.00", espessuraMm: 8, temperado: true }],
  linhas: [{ id: 1, nome: "Linha Exemplo 25", precoMetro: "38.00", trespasseCm: "3.0", descontoAlturaCm: "4.0", descontoVidroLarguraCm: "1.0", descontoVidroAlturaCm: "2.0" }],
  tipologias: [{ id: 9, nome: "Janela 2 folhas", categoria: "ALUMINIO", folhas: 2, modelo: "JANELA", propria: false, linhaAluminioId: 1, linhaAluminioNome: "Linha Exemplo 25", trespasseCm: "3.0", descontoAlturaCm: "4.0", meiaEsquadria: true, dataHoraCriacao: "2026-12-01T10:00:00-03:00" }],
});

describe("base local baixada da API", () => {
  it("a base completa guarda clientes, materiais, linhas e tipologias com todos os campos (FR-003, FR-027)", async () => {
    servidorSincronizacao({ base: () => COMPLETA });
    expect(await baixarBase()).toEqual({ estado: "ok" });
    expect(lerCopiaClientes()!.clientes[0]).toMatchObject({ id: 1, nome: "Maria Exemplo", telefone: "31900000000", endereco: "Rua Exemplo, 100", cidade: "Cidade Exemplo", ativo: true });
    expect(lerCopiaClientes()!.clientes[0].email).toBeNull();
    expect(lerCopia()!.materiais[0]).toMatchObject({ id: 1, preco: "380.00", espessuraMm: 8, temperado: true, categoria: "VIDRO", unidade: "M2", ativo: true });
    expect(lerLinhasLocais()![0]).toMatchObject({ id: 1, precoMetro: "38.00", trespasseCm: "3.0", descontoAlturaCm: "4.0", descontoVidroLarguraCm: "1.0", descontoVidroAlturaCm: "2.0", ativo: true });
    expect(lerTipologiasLocais()![0]).toMatchObject({ id: 9, categoria: "ALUMINIO", folhas: 2, modelo: "JANELA", propria: false, linhaAluminioId: 1, meiaEsquadria: true, ativo: true });
    expect(lerItem("meta", "ultimaSincronizacao")).toBe("2026-12-23T10:00:00-03:00");
  });

  it("não guarda usuários, senha, hash nem token: a base local só tem os armazéns de dados do negócio (SC-005)", async () => {
    servidorSincronizacao({ base: () => ({ ...COMPLETA, usuarios: [{ email: "x@y.z", senhaHash: "abc" }], token: "segredo" }) });
    await baixarBase();
    const tudo = JSON.stringify([lerCopiaClientes(), lerCopia(), lerLinhasLocais(), lerTipologiasLocais(), lerItem("meta", "ultimaSincronizacao")]);
    expect(tudo).not.toMatch(/senha|hash|token|segredo|usuarios/i);
  });

  it("a base incremental pede desde a última sincronização, aplica alterações e removidos por id", async () => {
    const api = servidorSincronizacao({ base: (desde) => (desde ? baseVazia({ completa: false, geradaEm: "2026-12-23T11:00:00-03:00", clientes: [{ id: 2, nome: "João", telefone: null, endereco: null, cidade: null }], materiais: [{ id: 1, nome: "Vidro temperado incolor 8mm", categoria: "VIDRO", unidade: "M2", preco: "400.00", espessuraMm: 8, temperado: true }], removidos: { clientes: [1], materiais: [], linhas: [], tipologias: [], orcamentos: [] } }) : COMPLETA) });
    await baixarBase();
    await baixarBase();
    expect(api.bases).toEqual([null, "2026-12-23T10:00:00-03:00"]);
    const clientes = lerCopiaClientes()!.clientes;
    expect(clientes.find((c) => c.id === 2)?.nome).toBe("João");
    expect(clientes.find((c) => c.id === 1)?.ativo).toBe(false);
    expect(lerCopia()!.materiais[0].preco).toBe("400.00");
    expect(lerItem("meta", "ultimaSincronizacao")).toBe("2026-12-23T11:00:00-03:00");
  });

  it("clientes novos pendentes de envio não são apagados pela base", async () => {
    gravarCopiaClientes([{ id: -1, nome: "Pendente", telefone: null, email: null, endereco: null, cidade: null, ativo: true, idLocal: "p1", pendente: true }]);
    servidorSincronizacao({ base: () => COMPLETA });
    await baixarBase();
    const nomes = lerCopiaClientes()!.clientes.map((c) => c.nome).sort();
    expect(nomes).toEqual(["Maria Exemplo", "Pendente"]);
  });

  it("rascunhos do servidor entram na base local, sem pisar no que está pendente no aparelho", async () => {
    const pendente = { ...novoRascunho({ clienteId: 12, clienteNome: "Maria", descricao: "Local", percentualInstalacao: "15", validadeDias: "15", item: { materialId: 2, larguraCm: "100,0", alturaCm: "100,0", quantidade: "1" } }), idServidor: 41, versao: 1 };
    gravarRascunho(pendente);
    const doServidor = dto({ id: 41, idLocal: pendente.idLocal, descricao: "No servidor", versao: 2 });
    const outro = dto({ id: 42, idLocal: "00000000-0000-4000-8000-000000000042", descricao: "Outro", numero: 149, numeroFormatado: "#0149" });
    servidorSincronizacao({ base: () => baseVazia({ orcamentos: [{ orcamento: doServidor, editadoEm: "2026-12-23T09:50:00-03:00" }, { orcamento: outro, editadoEm: "2026-12-23T09:51:00-03:00" }] }) });
    await baixarBase();
    expect(lerRascunho(pendente.idLocal)?.descricao).toBe("Local");
    expect(lerRascunho(outro.idLocal)).toMatchObject({ idServidor: 42, descricao: "Outro", sincronizado: true });
  });

  it("avisos da base viram avisos para a pessoa dispensar", async () => {
    servidorSincronizacao({ base: () => baseVazia({ completa: false, avisos: [{ orcamentoId: 10, mensagem: "Este orçamento foi alterado em outro aparelho." }] }) });
    await baixarBase();
    const avisos = (await import("@/lib/offline/conflitos")).listarAvisos();
    expect(avisos[0]).toMatchObject({ orcamentoId: 10, motivo: "Este orçamento foi alterado em outro aparelho.", situacao: "ABERTO" });
  });

  it("sem sessão devolve sessao e sem rede devolve rede, sem mexer na base", async () => {
    vi.spyOn(sessao, "obterToken").mockReturnValue(null);
    expect(await baixarBase()).toEqual({ estado: "sessao" });
    vi.spyOn(sessao, "obterToken").mockReturnValue("jwt");
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Failed to fetch"));
    expect(await baixarBase()).toEqual({ estado: "rede" });
    expect(lerCopiaClientes()).toBeNull();
  });
});
