import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as sessao from "@/lib/auth/sessao";
import { baixarExcel, buscarLista, listarAprovados } from "@/lib/compras/api";

function responder(status: number, corpo: BodyInit, tipo = "application/json", extra: Record<string, string> = {}) {
  return vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(corpo, { status, headers: { "Content-Type": tipo, ...extra } }));
}

beforeEach(() => {
  sessao.reiniciarParaTeste();
  vi.spyOn(sessao, "obterToken").mockReturnValue("t");
});
afterEach(() => vi.restoreAllMocks());

describe("API da lista de compras", () => {
  it("busca a lista com abaterEstoque e converte números em texto", async () => {
    const f = responder(
      200,
      '{"sucesso":true,"mensagem":"Lista de compras gerada.","dados":{"orcamentoId":144,"numero":"0144","abaterEstoque":true,"grupos":[{"fornecedorId":3,"fornecedorNome":"A","itens":[{"materialId":21,"nome":"P","unidade":"barra","necessario":5,"emEstoque":2,"aComprar":3,"precoUnitario":180.00,"subtotal":540.10,"cadastrado":true}],"total":540.10}],"totalGeral":540.10,"avisos":[]}}',
    );
    const r = await buscarLista(144, false);
    expect(f.mock.calls[0][0]).toBe("/api/lista-compras/orcamento/144?abaterEstoque=false");
    expect(r.ok && r.dados.grupos[0].itens[0]).toMatchObject({ necessario: "5", precoUnitario: "180", subtotal: "540.1" });
    expect(r.ok && r.dados.totalGeral).toBe("540.1");
  });

  it("422 volta como recusada com a mensagem da API", async () => {
    responder(422, '{"sucesso":false,"mensagem":"A lista de compras só pode ser gerada para orçamento aprovado.","erros":[]}');
    const r = await buscarLista(1, true);
    expect(!r.ok && r.tipo).toBe("recusada");
    expect(!r.ok && r.mensagem).toBe("A lista de compras só pode ser gerada para orçamento aprovado.");
  });

  it("lista só aprovados da HU-15", async () => {
    const f = responder(200, '{"sucesso":true,"dados":{"itens":[{"id":144,"numeroFormatado":"#0144","clienteNome":"Fulana","status":"APROVADO"}],"pagina":0,"tamanho":100,"total":1}}');
    const r = await listarAprovados();
    expect(String(f.mock.calls[0][0])).toContain("status=APROVADO");
    expect(r.ok && r.dados).toEqual([{ id: 144, numeroFormatado: "#0144" }]);
  });

  it("baixa o xlsx com o token no cabeçalho e o nome do arquivo", async () => {
    const f = responder(200, "PK", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", {
      "Content-Disposition": 'attachment; filename="lista-compras-orcamento-0144.xlsx"',
    });
    const r = await baixarExcel(144, true);
    expect(f.mock.calls[0][0]).toBe("/api/lista-compras/orcamento/144/excel?abaterEstoque=true");
    expect((f.mock.calls[0][1]?.headers as Record<string, string>).Authorization).toBe("Bearer t");
    expect(r.ok && r.nome).toBe("lista-compras-orcamento-0144.xlsx");
  });

  it("falha ao gerar o arquivo mostra a mensagem fixa", async () => {
    responder(500, '{"sucesso":false,"mensagem":"x"}');
    const r = await baixarExcel(144, true);
    expect(!r.ok && r.mensagem).toBe("Não foi possível gerar o arquivo. Tente novamente.");
  });
});
