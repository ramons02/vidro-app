import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as sessao from "@/lib/auth/sessao";
import { criarFornecedor, inativarFornecedor, listarFornecedores, reativarFornecedor, removerFornecedor } from "@/lib/fornecedores/api";
import { formatarContato, linkWhatsappFornecedor } from "@/lib/fornecedores/formatar";

function responder(status: number, corpo: unknown) {
  return vi.spyOn(globalThis, "fetch").mockResolvedValue(
    new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } }),
  );
}

beforeEach(() => vi.spyOn(sessao, "obterToken").mockReturnValue("jwt"));
afterEach(() => vi.restoreAllMocks());

describe("cliente da API de fornecedores", () => {
  it("lista com inativos", async () => {
    const f = responder(200, { sucesso: true, mensagem: "ok", dados: [] });
    expect(await listarFornecedores()).toMatchObject({ ok: true });
    expect(f.mock.calls[0][0]).toBe("/api/fornecedores?incluirInativos=true");
  });

  it("cria com nome sem espaços nas pontas e só dígitos nos contatos", async () => {
    const f = responder(201, { sucesso: true, mensagem: "Fornecedor cadastrado.", dados: { id: 1 } });
    await criarFornecedor({ nome: " Alfa ", telefone: "(31) 3333-4444", whatsapp: "", categorias: ["VIDRO"], descricao: " ", prazoMedioDias: 5 });
    expect(JSON.parse(String(f.mock.calls[0][1]?.body))).toEqual({
      nome: "Alfa", telefone: "3133334444", whatsapp: "", categorias: ["VIDRO"], descricao: "", prazoMedioDias: 5,
    });
  });

  it("inativar e reativar usam PATCH; remover usa DELETE", async () => {
    const f = responder(200, { sucesso: true, mensagem: "ok", dados: null });
    await inativarFornecedor(3);
    await reativarFornecedor(3);
    await removerFornecedor(3);
    expect(f.mock.calls.map((c) => [c[0], c[1]?.method])).toEqual([
      ["/api/fornecedores/3/inativar", "PATCH"],
      ["/api/fornecedores/3/reativar", "PATCH"],
      ["/api/fornecedores/3", "DELETE"],
    ]);
  });

  it("409 traz podeInativar", async () => {
    responder(409, { sucesso: false, mensagem: "Fornecedor em uso. Deseja inativá-lo?", dados: { podeInativar: true, usos: 3 }, erros: [] });
    expect(await removerFornecedor(3)).toMatchObject({ ok: false, tipo: "conflito", dados: { podeInativar: true } });
  });
});

describe("formatação de contato", () => {
  it("formata e monta o link wa.me", () => {
    expect(formatarContato("31900000000")).toBe("(31) 90000-0000");
    expect(formatarContato("3133334444")).toBe("(31) 3333-4444");
    expect(formatarContato(null)).toBe("");
    expect(linkWhatsappFornecedor("31900000000")).toBe("https://wa.me/5531900000000");
    expect(linkWhatsappFornecedor("123")).toBeNull();
    expect(linkWhatsappFornecedor(null)).toBeNull();
  });
});
