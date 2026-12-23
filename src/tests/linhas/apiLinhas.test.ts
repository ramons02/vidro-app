import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as sessao from "@/lib/auth/sessao";
import { alternarLinha, criarLinha, editarLinha, listarLinhas } from "@/lib/linhas/api";

function responder(status: number, corpo: unknown) {
  return vi.spyOn(globalThis, "fetch").mockResolvedValue(
    new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } }),
  );
}

const DADOS = { nome: " Suprema 25 ", precoMetro: "38.00", trespasseCm: "3.0", descontoAlturaCm: "4.0" };

beforeEach(() => {
  vi.spyOn(sessao, "obterToken").mockReturnValue("jwt");
});
afterEach(() => vi.restoreAllMocks());

describe("cliente da API de linhas de alumínio", () => {
  it("lista com token e sem cache", async () => {
    const f = responder(200, { sucesso: true, mensagem: "ok", dados: [] });
    expect(await listarLinhas()).toMatchObject({ ok: true, dados: [] });
    expect(f.mock.calls[0][0]).toBe("/api/linhas-aluminio");
    expect(f.mock.calls[0][1]?.cache).toBe("no-store");
  });

  it("cria com POST e valores como texto decimal", async () => {
    const f = responder(201, { sucesso: true, mensagem: "Linha cadastrada.", dados: { id: 1 } });
    await criarLinha(DADOS);
    expect(f.mock.calls[0][1]?.method).toBe("POST");
    const corpo = String(f.mock.calls[0][1]?.body);
    expect(corpo).toContain('"precoMetro":"38.00"');
    expect(JSON.parse(corpo)).toEqual({ nome: "Suprema 25", precoMetro: "38.00", trespasseCm: "3.0", descontoAlturaCm: "4.0" });
  });

  it("edita com PUT, alterna com PATCH e trata 400, 422 e rede", async () => {
    const f = responder(200, { sucesso: true, mensagem: "Linha atualizada.", dados: { id: 2 } });
    await editarLinha(2, DADOS);
    expect(f.mock.calls[0][0]).toBe("/api/linhas-aluminio/2");
    expect(f.mock.calls[0][1]?.method).toBe("PUT");
    responder(200, { sucesso: true, mensagem: "Linha inativada.", dados: { id: 2 } });
    const g = vi.mocked(globalThis.fetch);
    await alternarLinha(2);
    expect(g.mock.calls.at(-1)?.[0]).toBe("/api/linhas-aluminio/2/toggle-status");
    expect(g.mock.calls.at(-1)?.[1]?.method).toBe("PATCH");
    responder(400, {
      sucesso: false,
      mensagem: "O trespasse não pode ser negativo.",
      erros: [{ campo: "trespasseCm", mensagem: "O trespasse não pode ser negativo." }],
    });
    expect(await criarLinha(DADOS)).toMatchObject({ ok: false, tipo: "validacao", erros: [{ campo: "trespasseCm" }] });
    responder(422, { sucesso: false, mensagem: "Já existe uma linha com esse nome." });
    expect(await criarLinha(DADOS)).toMatchObject({ ok: false, tipo: "recusada", mensagem: "Já existe uma linha com esse nome." });
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("x"));
    expect(await alternarLinha(2)).toMatchObject({ ok: false, tipo: "rede", mensagem: "Sem conexão. Conecte-se para alterar as linhas." });
  });
});
