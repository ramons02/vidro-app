import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as sessao from "@/lib/auth/sessao";
import { cadastrarClienteOffline, lerCopiaClientes } from "@/lib/offline/clientes";
import { reiniciarConectividadeParaTeste } from "@/lib/offline/conectividade";
import { dispositivoId, lerItem } from "@/lib/offline/db";
import { enfileirar, lerOperacao, listarFila, prontasParaEnvio } from "@/lib/offline/fila";
import { sincronizarAgora } from "@/lib/offline/sincronizacao";
import { gravarRascunho, lerRascunho, novoRascunho } from "@/lib/orcamentos/local";
import type { OrcamentoLocal } from "@/lib/orcamentos/tipos";
import { baseVazia, servidorSincronizacao } from "./apoioSincronizacao";

beforeEach(() => {
  vi.spyOn(sessao, "obterToken").mockReturnValue("jwt");
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
});
afterEach(() => {
  vi.restoreAllMocks();
  reiniciarConectividadeParaTeste();
});

function rascunho(descricao: string, extra: Partial<OrcamentoLocal> = {}): OrcamentoLocal {
  const o = { ...novoRascunho({ clienteId: 12, clienteNome: "Maria", descricao, percentualInstalacao: "15", validadeDias: "15", item: { materialId: 2, larguraCm: "120,0", alturaCm: "190,0", quantidade: "1", produto: undefined } }), ...extra };
  gravarRascunho(o);
  return o;
}

describe("sincronização da fila", () => {
  it("envia a fila em ordem, aplica o número oficial, remove a operação e tira a marca pendente", async () => {
    const a = rascunho("Primeiro");
    const api = servidorSincronizacao();
    const r = await sincronizarAgora();
    expect(r).toBe("ok");
    expect(api.lotes).toHaveLength(1);
    expect(api.lotes[0][0]).toMatchObject({ tipo: "CRIAR_ORCAMENTO", idLocal: a.idLocal, versaoBase: null });
    expect(api.lotes[0][0].dados).toMatchObject({ idLocal: a.idLocal, clienteId: 12 });
    const local = lerRascunho(a.idLocal)!;
    expect(local).toMatchObject({ sincronizado: true, numeroFormatado: "#0150", versao: 1 });
    expect(local.idServidor).toBeGreaterThan(0);
    expect(listarFila()).toHaveLength(0);
  });

  it("manda o dispositivoId e o horário da edição", async () => {
    rascunho("X");
    const api = servidorSincronizacao();
    await sincronizarAgora();
    expect(api.lotes[0][0].editadoEm).toMatch(/^\d{4}-\d\d-\d\dT/);
    expect(dispositivoId()).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("envia no máximo 50 operações por chamada", async () => {
    for (let i = 0; i < 60; i++) {
      enfileirar({ tipo: "CRIAR_CLIENTE", idLocal: `c${i}`, dados: { nome: `C${i}`, idLocal: `c${i}` }, editadoEm: new Date(Date.UTC(2026, 11, 23, 10, 0, i)).toISOString(), versaoBase: null });
    }
    const api = servidorSincronizacao();
    await sincronizarAgora();
    expect(api.lotes.map((l) => l.length)).toEqual([50, 10]);
  });

  it("rede cai no meio do envio: nada se perde e nada duplica ao reenviar (SC-002)", async () => {
    for (let i = 0; i < 20; i++) {
      enfileirar({ tipo: "CRIAR_CLIENTE", idLocal: `c${i}`, dados: { nome: `C${i}`, idLocal: `c${i}` }, editadoEm: new Date(Date.UTC(2026, 11, 23, 10, 0, i)).toISOString(), versaoBase: null });
    }
    // A primeira chamada é aplicada no servidor, mas a resposta se perde.
    const api = servidorSincronizacao({ cairDepoisDeAplicar: [1] });
    const r1 = await sincronizarAgora();
    expect(r1).toBe("semConexao");
    expect(listarFila()).toHaveLength(20);
    expect(prontasParaEnvio()).toHaveLength(0);
    const antes = Date.now();
    vi.spyOn(Date, "now").mockReturnValue(antes + 61_000);
    const r2 = await sincronizarAgora();
    expect(r2).toBe("ok");
    expect(listarFila()).toHaveLength(0);
    expect(api.aplicacoes).toHaveLength(20);
    expect(new Set(api.aplicacoes).size).toBe(20);
  });

  it("falha antes de chegar ao servidor mantém tudo na fila com espera crescente", async () => {
    const a = rascunho("A");
    servidorSincronizacao({ cairAntesDeAplicar: [1] });
    await sincronizarAgora();
    const op = listarFila()[0];
    expect(op).toMatchObject({ idLocal: a.idLocal, tentativas: 1, situacao: "PENDENTE" });
    expect(new Date(op.proximaTentativa as string).getTime()).toBeGreaterThan(Date.now());
    expect(lerRascunho(a.idLocal)?.sincronizado).toBe(false);
  });

  it("erro 5xx mantém na fila e tenta de novo depois", async () => {
    rascunho("A");
    servidorSincronizacao({ statusPost: 503 });
    await sincronizarAgora();
    expect(listarFila()[0]).toMatchObject({ tentativas: 1, situacao: "PENDENTE" });
  });

  it("erro de validação 4xx marca a operação Com erro, avisa e mantém os dados (FR-016)", async () => {
    const a = rascunho("A");
    servidorSincronizacao({ statusPost: 400 });
    await sincronizarAgora();
    const op = listarFila()[0];
    expect(op).toMatchObject({ situacao: "COM_ERRO" });
    expect(op.mensagem).toBeTruthy();
    expect(lerRascunho(a.idLocal)?.descricao).toBe("A");
    expect(prontasParaEnvio()).toHaveLength(0);
  });

  it("REJEITADA por validação deixa Com erro com a mensagem do servidor", async () => {
    const a = rascunho("A");
    servidorSincronizacao({ decidir: () => ({ resultado: "REJEITADA", mensagem: "Cliente não encontrado.", orcamento: null, orcamentoId: null, versao: null }) });
    await sincronizarAgora();
    expect(listarFila()[0]).toMatchObject({ situacao: "COM_ERRO", mensagem: "Cliente não encontrado." });
    expect(lerRascunho(a.idLocal)?.sincronizado).toBe(false);
  });

  it("só uma sincronização por vez: chamadas simultâneas enviam uma única vez (trava)", async () => {
    rascunho("A");
    const api = servidorSincronizacao();
    const [x, y] = await Promise.all([sincronizarAgora(), sincronizarAgora()]);
    expect([x, y].sort()).toEqual(["ocupado", "ok"].sort());
    expect(api.lotes).toHaveLength(1);
  });

  it("com várias abas, a trava do navegador deixa só uma enviar", async () => {
    const pedidos: string[] = [];
    const segura = { liberar: () => {} };
    let ocupado = false;
    Object.defineProperty(navigator, "locks", {
      configurable: true,
      value: {
        request: async (_n: string, _o: unknown, cb: (l: unknown) => Promise<unknown>) => {
          if (ocupado) return cb(null);
          ocupado = true;
          try {
            return await cb({});
          } finally {
            ocupado = false;
            segura.liberar();
          }
        },
      },
    });
    rascunho("A");
    servidorSincronizacao();
    const [x, y] = await Promise.all([sincronizarAgora(), sincronizarAgora()]);
    pedidos.push(x, y);
    expect(pedidos.sort()).toEqual(["ocupado", "ok"].sort());
    // @ts-expect-error limpa o simulado
    delete navigator.locks;
  });

  it("sem conexão não tenta enviar", async () => {
    rascunho("A");
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const api = servidorSincronizacao();
    expect(await sincronizarAgora()).toBe("semConexao");
    expect(api.spy).not.toHaveBeenCalled();
  });

  it("sem sessão (sem token) não envia e mantém a fila", async () => {
    rascunho("A");
    vi.spyOn(sessao, "obterToken").mockReturnValue(null);
    servidorSincronizacao();
    expect(await sincronizarAgora()).toBe("sessao");
    expect(listarFila()).toHaveLength(1);
  });

  it("cliente novo vai antes do orçamento e o rascunho é reapontado para o id oficial (FR-026)", async () => {
    const cliente = cadastrarClienteOffline({ nome: "Cliente Novo", telefone: "", email: "", endereco: "", cidade: "", documento: "", numero: "", bairro: "", uf: "", cep: "" });
    const r = rascunho("Obra", { clienteId: cliente.id, clienteIdLocal: cliente.idLocal! });
    const api = servidorSincronizacao({ base: () => baseVazia({ clientes: [{ id: 500, nome: "Cliente Novo", telefone: null, endereco: null, cidade: null }] }) });
    await sincronizarAgora();
    expect(api.lotes[0].map((o) => o.tipo)).toEqual(["CRIAR_CLIENTE", "CRIAR_ORCAMENTO"]);
    expect(api.lotes[0][1]).toMatchObject({ clienteIdLocal: cliente.idLocal });
    const oficial = lerCopiaClientes()!.clientes.find((c) => c.id === 500)!;
    expect(oficial).toMatchObject({ id: 500, nome: "Cliente Novo" });
    expect(oficial.pendente).toBeUndefined();
    expect(lerRascunho(r.idLocal)).toMatchObject({ clienteId: 500, sincronizado: true });
    expect(lerRascunho(r.idLocal)?.clienteIdLocal).toBeUndefined();
  });

  it("edição que chega depois de o envio ter saído vira nova operação com a versão devolvida", async () => {
    const a = rascunho("A");
    servidorSincronizacao({ cairDepoisDeAplicar: [1] });
    await sincronizarAgora();
    const primeira = listarFila()[0];
    gravarRascunho({ ...a, descricao: "A editado", ultimaAlteracao: new Date(Date.now() + 1000).toISOString() });
    const fila = listarFila();
    expect(fila).toHaveLength(2);
    expect(fila[1]).toMatchObject({ tipo: "EDITAR_ORCAMENTO", versaoBase: 1 });
    expect(lerOperacao(primeira.chave)).toBeTruthy();
  });

  it("depois de enviar, baixa de novo as alterações da base desde a última sincronização (FR-022)", async () => {
    const api = servidorSincronizacao();
    await sincronizarAgora();
    await sincronizarAgora();
    expect(api.bases[0]).toBeNull();
    expect(api.bases[1]).toBe("2026-12-23T10:00:00-03:00");
    expect(lerItem("meta", "ultimaSincronizacao")).toBe("2026-12-23T10:00:00-03:00");
  });
});
