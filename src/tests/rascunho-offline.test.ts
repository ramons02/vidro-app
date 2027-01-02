import { describe, expect, it } from "vitest";
import { listarFila } from "@/lib/offline/fila";
import { gravarRascunho, lerRascunho, novoRascunho } from "@/lib/orcamentos/local";
import type { OrcamentoLocal } from "@/lib/orcamentos/tipos";

function rascunho(extra: Partial<OrcamentoLocal> = {}, item = { materialId: 2, larguraCm: "120,0", alturaCm: "190,0", quantidade: "1", produto: undefined }): OrcamentoLocal {
  return {
    ...novoRascunho({ clienteId: 12, clienteNome: "Maria Fernandes", descricao: "Box", percentualInstalacao: "15", validadeDias: "15", item }),
    ...extra,
  };
}

describe("rascunho offline", () => {
  it("salva no aparelho, fica pendente e entra na fila como CRIAR_ORCAMENTO com o idLocal", () => {
    const r = rascunho();
    gravarRascunho(r);
    expect(lerRascunho(r.idLocal)).toMatchObject({ sincronizado: false });
    expect(listarFila()).toHaveLength(1);
    expect(listarFila()[0]).toMatchObject({ tipo: "CRIAR_ORCAMENTO", idLocal: r.idLocal, versaoBase: null, editadoEm: r.ultimaAlteracao });
    expect(listarFila()[0].dados).toMatchObject({ idLocal: r.idLocal, clienteId: 12, descricao: "Box" });
  });

  it("funde as edições seguintes do mesmo rascunho em uma só operação", () => {
    const r = rascunho();
    gravarRascunho(r);
    gravarRascunho({ ...r, descricao: "Box de banheiro", ultimaAlteracao: "2026-12-23T11:00:00.000Z" });
    gravarRascunho({ ...r, descricao: "Box de banheiro 2", ultimaAlteracao: "2026-12-23T11:05:00.000Z" });
    expect(listarFila()).toHaveLength(1);
    expect(listarFila()[0].dados).toMatchObject({ descricao: "Box de banheiro 2" });
    expect(listarFila()[0].editadoEm).toBe("2026-12-23T11:05:00.000Z");
  });

  it("rascunho incompleto fica só no aparelho, sem operação, até ficar enviável", () => {
    const r = rascunho({}, { materialId: 2, larguraCm: "", alturaCm: "", quantidade: "1", produto: undefined });
    gravarRascunho(r);
    expect(listarFila()).toHaveLength(0);
    expect(lerRascunho(r.idLocal)?.sincronizado).toBe(false);
  });

  it("edição de orçamento que já existe no servidor vira EDITAR_ORCAMENTO com a versão-base", () => {
    const r = rascunho({ idServidor: 150, versao: 3, numeroFormatado: "#0150" });
    gravarRascunho(r);
    expect(listarFila()[0]).toMatchObject({ tipo: "EDITAR_ORCAMENTO", orcamentoId: 150, versaoBase: 3 });
  });

  it("orçamento sincronizado não entra na fila", () => {
    gravarRascunho(rascunho({ sincronizado: true, idServidor: 1, versao: 1 }));
    expect(listarFila()).toHaveLength(0);
  });

  it("rascunho de cliente cadastrado offline vai com clienteIdLocal e sem clienteId", () => {
    const r = rascunho({ clienteId: -1, clienteIdLocal: "c-local-1" });
    gravarRascunho(r);
    expect(listarFila()[0]).toMatchObject({ clienteIdLocal: "c-local-1" });
    expect((listarFila()[0].dados as { clienteId: number | null }).clienteId).toBeNull();
  });
});
