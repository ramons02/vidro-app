import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as sessao from "@/lib/auth/sessao";
import { listarAvisos } from "@/lib/offline/conflitos";
import { listarFila } from "@/lib/offline/fila";
import { gravarRascunho, lerRascunho, novoRascunho } from "@/lib/orcamentos/local";
import { sincronizar } from "@/lib/orcamentos/sincronia";
import { dto, servidorFalso } from "./orcamento/apoio";
import { servidorSincronizacao } from "./apoioSincronizacao";

beforeEach(() => {
  vi.spyOn(sessao, "obterToken").mockReturnValue("jwt");
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
});
afterEach(() => vi.restoreAllMocks());

function pendente() {
  const o = { ...novoRascunho({ clienteId: 12, clienteNome: "Maria", descricao: "Minha versão", percentualInstalacao: "15", validadeDias: "15", item: { materialId: 2, larguraCm: "120,0", alturaCm: "190,0", quantidade: "1", produto: undefined } }), idServidor: 41, versao: 1 };
  gravarRascunho(o);
  return o;
}

/** Une a API de orçamentos (PUT online) com a de sincronização (fila), como no servidor real. */
function servidores(decidir: Parameters<typeof servidorSincronizacao>[0]) {
  const sinc = servidorSincronizacao(decidir);
  const real = sinc.spy.getMockImplementation()!;
  const orc = servidorFalso({
    rotas: [{ metodo: "PUT", caminho: /orcamentos\/41$/, responder: () => ({ status: 409, corpo: { mensagem: "O orçamento foi alterado em outro aparelho.", dados: dto({ id: 41, versao: 5, descricao: "Outro" }) } }) }],
  });
  const falso = orc.spy.getMockImplementation()!;
  orc.spy.mockImplementation(async (e, i) => (String(e).includes("/api/sincronizacao") ? real(e, i) : falso(e, i)));
  return { sinc, orc };
}

describe("409 do salvamento online (FR-025)", () => {
  it("reenvia a edição pela fila e a mesma regra de conflito decide (edição mais recente vence)", async () => {
    const o = pendente();
    const { sinc } = servidores({ decidir: (op) => ({ resultado: "APLICADA_COM_AVISO", mensagem: "Esta alteração substituiu uma mais antiga feita em outro aparelho.", orcamento: dto({ id: 41, idLocal: op.idLocal, versao: 6 }), orcamentoId: 41, versao: 6 }) });
    const r = await sincronizar(o.idLocal);
    expect(r).toMatchObject({ estado: "sincronizado", conflito: true });
    expect(sinc.lotes).toHaveLength(1);
    expect(sinc.lotes[0][0]).toMatchObject({ tipo: "EDITAR_ORCAMENTO", orcamentoId: 41, versaoBase: 1 });
    expect(lerRascunho(o.idLocal)).toMatchObject({ versao: 6, sincronizado: true });
    expect(listarFila()).toHaveLength(0);
  });

  it("quando o servidor é mais recente, a edição local vira versão descartada guardada", async () => {
    const o = pendente();
    servidores({ decidir: (op) => ({ resultado: "DESCARTADA_POR_CONFLITO", mensagem: "Este orçamento foi alterado em outro aparelho; foi mantida a alteração mais recente (23/12/2026 10:00).", orcamento: dto({ id: 41, idLocal: op.idLocal, versao: 5, descricao: "Outro" }), orcamentoId: 41, versao: 5 }) });
    const r = await sincronizar(o.idLocal);
    expect(r).toMatchObject({ estado: "descartada" });
    expect(listarAvisos()[0].copia?.descricao).toBe("Minha versão");
    expect(lerRascunho(o.idLocal)).toMatchObject({ descricao: "Outro", versao: 5 });
  });
});
