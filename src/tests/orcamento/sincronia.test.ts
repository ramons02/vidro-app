import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as sessao from "@/lib/auth/sessao";
import { gravarRascunho, lerRascunho, novoRascunho } from "@/lib/orcamentos/local";
import { pedidoDe, sincronizar } from "@/lib/orcamentos/sincronia";
import type { OrcamentoLocal } from "@/lib/orcamentos/tipos";
import { dto, servidorFalso } from "./apoio";

beforeEach(() => vi.spyOn(sessao, "obterToken").mockReturnValue("jwt"));
afterEach(() => vi.restoreAllMocks());

function rascunho(extra: Partial<OrcamentoLocal> = {}): OrcamentoLocal {
  const o = novoRascunho({
    clienteId: 12,
    clienteNome: "Maria Fernandes",
    descricao: "Box de banheiro",
    percentualInstalacao: "15",
    validadeDias: "15",
    item: { materialId: 2, larguraCm: "120,0", alturaCm: "190,0", quantidade: "1" },
  });
  const r = { ...o, ...extra };
  gravarRascunho(r);
  return r;
}

describe("pedido ao servidor", () => {
  it("leva o identificador local, medidas com ponto e nenhum valor calculado", () => {
    const o = rascunho();
    const p = pedidoDe(o)!;
    expect(p).toEqual({
      idLocal: o.idLocal,
      clienteId: 12,
      descricao: "Box de banheiro",
      percentualInstalacao: "15.00",
      validadeDias: 15,
      itens: [{ idLocal: o.itens[0].idLocal, tipo: "VIDRO", materialId: 2, larguraCm: "120.0", alturaCm: "190.0", quantidade: 1 }],
    });
    expect(JSON.stringify(p)).not.toMatch(/valor|area|total/i);
  });

  it("não monta pedido com cliente, material ou medida faltando", () => {
    expect(pedidoDe(rascunho({ clienteId: null }))).toBeNull();
    expect(pedidoDe(rascunho({ descricao: "  " }))).toBeNull();
    const o = rascunho();
    expect(pedidoDe({ ...o, itens: [{ ...o.itens[0], larguraCm: "" }] })).toBeNull();
    expect(pedidoDe({ ...o, itens: [{ ...o.itens[0], materialId: null }] })).toBeNull();
  });
});

describe("sincronização idempotente", () => {
  it("cria no servidor, guarda número, versão e identificadores e marca como sincronizado", async () => {
    const o = rascunho();
    const { pedidos } = servidorFalso({
      rotas: [{ metodo: "POST", caminho: /orcamentos$/, responder: () => ({ status: 201, corpo: { mensagem: "Orçamento criado.", dados: dto({ idLocal: o.idLocal }) } }) }],
    });
    const r = await sincronizar(o.idLocal);
    expect(r.estado).toBe("sincronizado");
    expect(pedidos).toHaveLength(1);
    const salvo = lerRascunho(o.idLocal)!;
    expect(salvo).toMatchObject({ idServidor: 41, versao: 1, numeroFormatado: "#0148", sincronizado: true });
    expect(salvo.itens[0].idServidor).toBe(90);
    expect(salvo.servidor?.valorTotal).toBe("996.36");
  });

  it("depois de criado, as alterações vão por PUT com a versão e o id do item", async () => {
    const o = rascunho();
    const rotas = [
      { metodo: "POST", caminho: /orcamentos$/, responder: () => ({ status: 201, corpo: { dados: dto({ idLocal: o.idLocal }) } }) },
      { metodo: "PUT", caminho: /orcamentos\/41$/, responder: () => ({ status: 200, corpo: { dados: dto({ idLocal: o.idLocal, versao: 2 }) } }) },
    ];
    const { pedidos } = servidorFalso({ rotas });
    await sincronizar(o.idLocal);
    gravarRascunho({ ...lerRascunho(o.idLocal)!, descricao: "Box e espelho", sincronizado: false, ultimaAlteracao: "2026-12-23T11:00:00.000Z" });
    const r = await sincronizar(o.idLocal);
    expect(r.estado).toBe("sincronizado");
    const put = pedidos[1];
    expect(put.metodo).toBe("PUT");
    expect(put.corpo).toMatchObject({ versao: 1, descricao: "Box e espelho" });
    expect((put.corpo as { itens: { id: number }[] }).itens[0].id).toBe(90);
    expect(lerRascunho(o.idLocal)?.versao).toBe(2);
  });

  it("sem conexão fica pendente e o reenvio usa o mesmo identificador, sem duplicar", async () => {
    const o = rascunho();
    const spy = vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new TypeError("falhou"));
    const r1 = await sincronizar(o.idLocal);
    expect(r1.estado).toBe("pendente");
    expect(lerRascunho(o.idLocal)?.sincronizado).toBe(false);
    spy.mockRestore();
    const { pedidos } = servidorFalso({
      rotas: [{ metodo: "POST", caminho: /orcamentos$/, responder: () => ({ status: 200, corpo: { mensagem: "Orçamento já sincronizado.", dados: dto({ idLocal: o.idLocal }) } }) }],
    });
    const r2 = await sincronizar(o.idLocal);
    expect(r2.estado).toBe("sincronizado");
    expect((pedidos[0].corpo as { idLocal: string }).idLocal).toBe(o.idLocal);
    expect(lerRascunho(o.idLocal)?.idServidor).toBe(41);
  });

  it("duas chamadas ao mesmo tempo viram um único envio", async () => {
    const o = rascunho();
    const { pedidos } = servidorFalso({
      rotas: [{ metodo: "POST", caminho: /orcamentos$/, responder: () => ({ status: 201, corpo: { dados: dto({ idLocal: o.idLocal }) } }) }],
    });
    const [a, b] = await Promise.all([sincronizar(o.idLocal), sincronizar(o.idLocal)]);
    expect(a.estado).toBe("sincronizado");
    expect(b.estado).toBe("sincronizado");
    expect(pedidos.filter((p) => p.metodo === "POST")).toHaveLength(1);
  });

  it("conflito de versão: avisa e reenvia sobre a versão atual, valendo a última alteração", async () => {
    const o = rascunho({ idServidor: 41, versao: 1, sincronizado: false });
    let chamada = 0;
    const { pedidos } = servidorFalso({
      rotas: [
        {
          metodo: "PUT",
          caminho: /orcamentos\/41$/,
          responder: () =>
            ++chamada === 1
              ? { status: 409, corpo: { mensagem: "O orçamento foi alterado em outro aparelho.", dados: dto({ versao: 5, descricao: "Outro" }) } }
              : { status: 200, corpo: { dados: dto({ versao: 6 }) } },
        },
      ],
    });
    const r = await sincronizar(o.idLocal);
    expect(r).toMatchObject({ estado: "sincronizado", conflito: true });
    expect(pedidos).toHaveLength(2);
    expect((pedidos[1].corpo as { versao: number }).versao).toBe(5);
    expect((pedidos[1].corpo as { descricao: string }).descricao).toBe("Box de banheiro");
    expect(lerRascunho(o.idLocal)?.versao).toBe(6);
  });

  it("orçamento fora de Rascunho vira somente leitura e a alteração é recusada", async () => {
    const o = rascunho({ idServidor: 41, versao: 3, sincronizado: false });
    servidorFalso({
      rotas: [{ metodo: "PUT", caminho: /orcamentos\/41$/, responder: () => ({ status: 409, corpo: { mensagem: "Orçamento enviado não pode ser alterado." } }) }],
    });
    const r = await sincronizar(o.idLocal);
    expect(r).toMatchObject({ estado: "somenteLeitura", mensagem: "Orçamento enviado não pode ser alterado." });
    expect(lerRascunho(o.idLocal)?.status).not.toBe("RASCUNHO");
  });

  it("recusa de negócio (material inativo) mostra a mensagem e mantém o rascunho pendente", async () => {
    const o = rascunho();
    servidorFalso({
      rotas: [{ metodo: "POST", caminho: /orcamentos$/, responder: () => ({ status: 422, corpo: { mensagem: "Material inativo. Escolha outro tipo de vidro." } }) }],
    });
    const r = await sincronizar(o.idLocal);
    expect(r).toMatchObject({ estado: "falha", mensagem: "Material inativo. Escolha outro tipo de vidro." });
    expect(lerRascunho(o.idLocal)?.sincronizado).toBe(false);
  });

  it("rascunho incompleto não é enviado", async () => {
    const o = rascunho({ descricao: "" });
    const { spy } = servidorFalso();
    const r = await sincronizar(o.idLocal);
    expect(r.estado).toBe("incompleto");
    expect(spy).not.toHaveBeenCalled();
  });

  it("alteração feita durante o envio mantém o rascunho pendente", async () => {
    const o = rascunho();
    servidorFalso({
      rotas: [
        {
          metodo: "POST",
          caminho: /orcamentos$/,
          responder: () => {
            gravarRascunho({ ...lerRascunho(o.idLocal)!, descricao: "Mudou", ultimaAlteracao: "2099-01-01T00:00:00.000Z" });
            return { status: 201, corpo: { dados: dto({ idLocal: o.idLocal }) } };
          },
        },
      ],
    });
    await sincronizar(o.idLocal);
    const s = lerRascunho(o.idLocal)!;
    expect(s.sincronizado).toBe(false);
    expect(s.descricao).toBe("Mudou");
    expect(s.idServidor).toBe(41);
  });
});
