import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as sessao from "@/lib/auth/sessao";
import {
  criarCliente,
  desativarCliente,
  editarCliente,
  historicoCliente,
  listarClientes,
  removerCliente,
} from "@/lib/clientes/api";

function responder(status: number, corpo: unknown) {
  return vi.spyOn(globalThis, "fetch").mockResolvedValue(
    new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } }),
  );
}

const FORM = { nome: " Maria ", telefone: "(31) 98822-1010", email: "", endereco: " ", cidade: "BH", documento: "", numero: "", bairro: "", uf: "", cep: "" };

beforeEach(() => {
  vi.spyOn(sessao, "obterToken").mockReturnValue("jwt");
});
afterEach(() => vi.restoreAllMocks());

describe("cliente da API de clientes", () => {
  it("lista com desativados, token e sem cache", async () => {
    const f = responder(200, { sucesso: true, mensagem: "ok", dados: [] });
    expect(await listarClientes()).toMatchObject({ ok: true, dados: [] });
    const [url, init] = f.mock.calls[0];
    expect(url).toBe("/api/clientes?incluirDesativados=true");
    expect(init?.cache).toBe("no-store");
    expect((init?.headers as Record<string, string>).Authorization).toBe("Bearer jwt");
  });

  it("cria com campos vazios como nulos e telefone com máscara (a API guarda só dígitos)", async () => {
    const f = responder(201, { sucesso: true, mensagem: "Cliente cadastrado.", dados: { id: 9 } });
    const r = await criarCliente(FORM);
    expect(r).toMatchObject({ ok: true, mensagem: "Cliente cadastrado." });
    expect(f.mock.calls[0][1]?.method).toBe("POST");
    expect(JSON.parse(String(f.mock.calls[0][1]?.body))).toEqual({
      nome: "Maria",
      telefone: "(31) 98822-1010",
      email: null,
      endereco: null,
      cidade: "BH",
      documento: null,
      numero: null,
      bairro: null,
      uf: null,
      cep: null,
    });
  });

  it("edita com PUT e devolve os erros de campo no 400", async () => {
    const f = responder(400, {
      sucesso: false,
      mensagem: "Informe o nome do cliente.",
      erros: [{ campo: "nome", mensagem: "Informe o nome do cliente." }],
    });
    const r = await editarCliente(4, FORM);
    expect(f.mock.calls[0][0]).toBe("/api/clientes/4");
    expect(f.mock.calls[0][1]?.method).toBe("PUT");
    expect(r).toMatchObject({ ok: false, tipo: "validacao", erros: [{ campo: "nome" }] });
  });

  it("remover com vínculo devolve conflito com podeDesativar", async () => {
    responder(409, { sucesso: false, mensagem: "Este cliente tem orçamentos...", dados: { podeDesativar: true } });
    expect(await removerCliente(3)).toMatchObject({
      ok: false,
      tipo: "conflito",
      dados: { podeDesativar: true },
    });
  });

  it("remover com sucesso aceita dados nulos", async () => {
    responder(200, { sucesso: true, mensagem: "Cliente removido.", dados: null });
    expect(await removerCliente(3)).toMatchObject({ ok: true, mensagem: "Cliente removido." });
  });

  it("desativa, lê o histórico e trata 404, 401 e rede", async () => {
    const f = responder(200, { sucesso: true, mensagem: "Cliente desativado.", dados: { id: 1 } });
    await desativarCliente(1);
    expect(f.mock.calls[0][0]).toBe("/api/clientes/1/desativar");
    responder(404, { sucesso: false, mensagem: "Cliente não encontrado." });
    expect(await historicoCliente(1)).toMatchObject({ ok: false, tipo: "recusada", mensagem: "Cliente não encontrado." });
    responder(401, {});
    expect(await listarClientes()).toMatchObject({ ok: false, tipo: "sessao" });
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("falhou"));
    expect(await desativarCliente(1)).toMatchObject({
      ok: false,
      tipo: "rede",
      mensagem: "Sem conexão. Conecte-se para alterar este cliente.",
    });
  });

  it("sem token não chama a rede", async () => {
    vi.spyOn(sessao, "obterToken").mockReturnValue(null);
    const f = vi.spyOn(globalThis, "fetch");
    expect(await listarClientes()).toMatchObject({ ok: false, tipo: "sessao" });
    expect(f).not.toHaveBeenCalled();
  });
});
