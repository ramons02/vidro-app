import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AvisoConflito from "@/components/offline/AvisoConflito";
import * as sessao from "@/lib/auth/sessao";
import { listarAvisos } from "@/lib/offline/conflitos";
import { listarFila } from "@/lib/offline/fila";
import { sincronizarAgora } from "@/lib/offline/sincronizacao";
import { gravarRascunho, lerRascunho, novoRascunho } from "@/lib/orcamentos/local";
import { dto } from "./orcamento/apoio";
import { servidorSincronizacao } from "./apoioSincronizacao";

beforeEach(() => {
  vi.spyOn(sessao, "obterToken").mockReturnValue("jwt");
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
});
afterEach(() => vi.restoreAllMocks());

function editado() {
  const o = { ...novoRascunho({ clienteId: 12, clienteNome: "Maria", descricao: "Minha versão", percentualInstalacao: "15", validadeDias: "15", item: { materialId: 2, larguraCm: "120,0", alturaCm: "190,0", quantidade: "1", produto: undefined } }), idServidor: 41, versao: 1, numeroFormatado: "#0148" };
  gravarRascunho(o);
  return o;
}

const MSG_DESCARTADA = "Este orçamento foi alterado em outro aparelho; foi mantida a alteração mais recente (23/12/2026 10:00).";

describe("conflito entre aparelhos", () => {
  it("cópia descartada fica guardada, o orçamento volta ao estado do servidor e a fila esvazia (SC-003)", async () => {
    const o = editado();
    servidorSincronizacao({ decidir: () => ({ resultado: "DESCARTADA_POR_CONFLITO", mensagem: MSG_DESCARTADA, orcamento: dto({ id: 41, idLocal: o.idLocal, descricao: "Versão do servidor", versao: 3 }), orcamentoId: 41, versao: 3 }) });
    await sincronizarAgora();
    const avisos = listarAvisos();
    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toMatchObject({ motivo: MSG_DESCARTADA, situacao: "ABERTO", orcamentoId: 41 });
    expect(avisos[0].copia?.descricao).toBe("Minha versão");
    expect(lerRascunho(o.idLocal)).toMatchObject({ descricao: "Versão do servidor", versao: 3, sincronizado: true });
    expect(listarFila()).toHaveLength(0);
  });

  it("o aviso oferece Ver minha versão e Dispensar", async () => {
    const u = userEvent.setup();
    const o = editado();
    servidorSincronizacao({ decidir: () => ({ resultado: "DESCARTADA_POR_CONFLITO", mensagem: MSG_DESCARTADA, orcamento: dto({ id: 41, idLocal: o.idLocal, versao: 3 }), orcamentoId: 41, versao: 3 }) });
    await sincronizarAgora();
    render(<AvisoConflito />);
    expect(screen.getByText(MSG_DESCARTADA)).toBeInTheDocument();
    await u.click(screen.getByRole("button", { name: "Ver minha versão" }));
    const dialogo = screen.getByRole("dialog", { name: "Minha versão" });
    expect(within(dialogo).getByText("Minha versão", { selector: "dd" })).toBeInTheDocument();
    await u.click(within(dialogo).getByRole("button", { name: "Fechar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    await u.click(screen.getByRole("button", { name: "Dispensar" }));
    expect(screen.queryByText(MSG_DESCARTADA)).toBeNull();
    expect(listarAvisos()).toHaveLength(0);
  });

  it("enquanto a pessoa não dispensar, a versão descartada continua no aparelho", async () => {
    const o = editado();
    servidorSincronizacao({ decidir: () => ({ resultado: "DESCARTADA_POR_CONFLITO", mensagem: MSG_DESCARTADA, orcamento: dto({ id: 41, idLocal: o.idLocal, versao: 3 }), orcamentoId: 41, versao: 3 }) });
    await sincronizarAgora();
    const { unmount } = render(<AvisoConflito />);
    unmount();
    expect(listarAvisos()[0].copia?.descricao).toBe("Minha versão");
  });

  it("edição que vence com conflito mostra o aviso de substituição, sem versão para ver", async () => {
    const o = editado();
    servidorSincronizacao({ decidir: () => ({ resultado: "APLICADA_COM_AVISO", mensagem: "Esta alteração substituiu uma mais antiga feita em outro aparelho.", orcamento: dto({ id: 41, idLocal: o.idLocal, versao: 2 }), orcamentoId: 41, versao: 2 }) });
    await sincronizarAgora();
    render(<AvisoConflito />);
    expect(screen.getByText("Esta alteração substituiu uma mais antiga feita em outro aparelho.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ver minha versão" })).toBeNull();
    expect(screen.getByRole("button", { name: "Dispensar" })).toBeInTheDocument();
    expect(lerRascunho(o.idLocal)).toMatchObject({ sincronizado: true, versao: 2 });
  });

  it("edição de orçamento que deixou de ser rascunho é rejeitada e a cópia local é mantida (FR-015)", async () => {
    const o = editado();
    servidorSincronizacao({ decidir: () => ({ resultado: "REJEITADA", mensagem: "Este orçamento já foi enviado e não pode mais ser editado.", orcamento: null, orcamentoId: null, versao: null }) });
    await sincronizarAgora();
    expect(listarAvisos()[0]).toMatchObject({ motivo: "Este orçamento já foi enviado e não pode mais ser editado.", situacao: "ABERTO" });
    expect(listarAvisos()[0].copia?.descricao).toBe("Minha versão");
    expect(lerRascunho(o.idLocal)?.status).not.toBe("RASCUNHO");
    expect(listarFila()).toHaveLength(0);
  });

  it("valor recalculado avisa com o texto da spec (FR-019)", async () => {
    const o = editado();
    servidorSincronizacao({ decidir: () => ({ resultado: "APLICADA_COM_AVISO", mensagem: "O valor foi recalculado com os preços atuais.", totalMudou: true, orcamento: dto({ id: 41, idLocal: o.idLocal, versao: 2 }), orcamentoId: 41, versao: 2 }) });
    await sincronizarAgora();
    render(<AvisoConflito />);
    expect(screen.getByText("O valor foi recalculado com os preços atuais.")).toBeInTheDocument();
  });
});
