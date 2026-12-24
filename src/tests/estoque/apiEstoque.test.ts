import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as sessao from "@/lib/auth/sessao";
import {
  adicionarItem,
  alterarMinimo,
  historicoMovimentos,
  inativarItem,
  listarEstoque,
  registrarMovimento,
  reativarItem,
} from "@/lib/estoque/api";

function responder(status: number, corpo: unknown) {
  return vi.spyOn(globalThis, "fetch").mockResolvedValue(
    new Response(typeof corpo === "string" ? corpo : JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } }),
  );
}

beforeEach(() => {
  sessao.reiniciarParaTeste();
  vi.spyOn(sessao, "obterToken").mockReturnValue("t");
});
afterEach(() => vi.restoreAllMocks());

describe("API de estoque", () => {
  it("lista incluindo inativos e converte quantidades em texto, sem Number", async () => {
    const f = responder(
      200,
      '{"sucesso":true,"mensagem":"Estoque listado.","dados":[{"id":1,"materialId":10,"nome":"Vidro","unidade":"m²","fornecedorNome":null,"quantidade":2.500,"quantidadeMinima":0,"baixo":false,"ativo":true}]}',
    );
    const r = await listarEstoque();
    expect(f.mock.calls[0][0]).toBe("/api/estoque?inativos=true");
    expect(r.ok && r.dados[0]).toMatchObject({ quantidade: "2.5", quantidadeMinima: "0", unidade: "m²" });
  });

  it("aceita quantidade que já venha como texto", async () => {
    responder(200, { sucesso: true, dados: [{ id: 1, materialId: 1, nome: "A", unidade: "un", quantidade: "4.000", quantidadeMinima: "1.000", baixo: false, ativo: true }] });
    const r = await listarEstoque();
    expect(r.ok && r.dados[0].quantidade).toBe("4.000");
  });

  it("adicionar envia o mínimo como número JSON literal", async () => {
    const f = responder(201, { sucesso: true, mensagem: "Item adicionado ao estoque.", dados: { id: 1, materialId: 10, nome: "A", unidade: "un", quantidade: 0, quantidadeMinima: 6, baixo: false, ativo: true } });
    const r = await adicionarItem(10, "6");
    expect(f.mock.calls[0][1]?.method).toBe("POST");
    expect(f.mock.calls[0][1]?.body).toBe('{"materialId":10,"quantidadeMinima":6}');
    expect(r.ok).toBe(true);
  });

  it("alterar mínimo usa PUT", async () => {
    const f = responder(200, { sucesso: true, dados: { id: 1, materialId: 1, nome: "A", unidade: "m²", quantidade: 0, quantidadeMinima: 2.5, baixo: false, ativo: true } });
    await alterarMinimo(1, "2.5");
    expect(f.mock.calls[0][0]).toBe("/api/estoque/1");
    expect(f.mock.calls[0][1]?.method).toBe("PUT");
    expect(f.mock.calls[0][1]?.body).toBe('{"quantidadeMinima":2.5}');
  });

  it("movimento envia tipo, quantidade, data e observação", async () => {
    const f = responder(201, { sucesso: true, mensagem: "Movimento registrado.", dados: { id: 1, materialId: 1, nome: "A", unidade: "un", quantidade: 4, quantidadeMinima: 0, baixo: false, ativo: true } });
    await registrarMovimento(1, { tipo: "SAIDA", quantidade: "2", dataMovimento: "2026-12-23", observacao: " Obra " });
    expect(f.mock.calls[0][0]).toBe("/api/estoque/1/movimentos");
    expect(f.mock.calls[0][1]?.body).toBe('{"tipo":"SAIDA","quantidade":2,"dataMovimento":"2026-12-23","observacao":"Obra"}');
  });

  it("422 de saída vira recusada com a mensagem da API", async () => {
    responder(422, { sucesso: false, mensagem: "Saída maior que o estoque. Disponível: 3 un.", erros: [] });
    const r = await registrarMovimento(1, { tipo: "SAIDA", quantidade: "5", dataMovimento: "2026-12-23", observacao: "" });
    expect(r).toMatchObject({ ok: false, tipo: "recusada", mensagem: "Saída maior que o estoque. Disponível: 3 un." });
  });

  it("409 de duplicidade vira conflito", async () => {
    responder(409, { sucesso: false, mensagem: "Este material já está no estoque." });
    const r = await adicionarItem(10, "1");
    expect(r).toMatchObject({ ok: false, tipo: "conflito", mensagem: "Este material já está no estoque." });
  });

  it("histórico pagina e converte as quantidades", async () => {
    const f = responder(200, { sucesso: true, dados: [{ id: 7, tipo: "SAIDA", quantidade: 2, saldoApos: 4.5, dataMovimento: "2026-12-23", observacao: null, criadoEm: "2026-12-23T10:15:00-03:00" }] });
    const r = await historicoMovimentos(3, 2, 50);
    expect(f.mock.calls[0][0]).toBe("/api/estoque/3/movimentos?pagina=2&tamanho=50");
    expect(r.ok && r.dados[0]).toMatchObject({ quantidade: "2", saldoApos: "4.5" });
  });

  it("inativar e reativar usam toggle-status", async () => {
    const f = responder(200, { sucesso: true, dados: null });
    await inativarItem(5);
    await reativarItem(5);
    expect(f.mock.calls[0][0]).toBe("/api/estoque/5/toggle-status");
    expect(f.mock.calls[0][1]?.method).toBe("PATCH");
    expect(f.mock.calls[1][0]).toBe("/api/estoque/5/toggle-status");
  });

  it("sem rede devolve o aviso de conexão do estoque", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("falhou"));
    const r = await listarEstoque();
    expect(r).toMatchObject({ ok: false, tipo: "rede", mensagem: "Sem conexão. O estoque exige conexão." });
  });
});
