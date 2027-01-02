import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AvisoConexao from "@/components/offline/AvisoConexao";
import * as sessao from "@/lib/auth/sessao";
import { reiniciarConectividadeParaTeste } from "@/lib/offline/conectividade";
import { sincronizarAgora } from "@/lib/offline/sincronizacao";
import { gravarRascunho, novoRascunho } from "@/lib/orcamentos/local";
import { servidorSincronizacao } from "./apoioSincronizacao";

beforeEach(() => {
  vi.spyOn(sessao, "obterToken").mockReturnValue("jwt");
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
  gravarRascunho(novoRascunho({ clienteId: 12, clienteNome: "Maria", descricao: "Obra", percentualInstalacao: "15", validadeDias: "15", item: { materialId: 2, larguraCm: "120,0", alturaCm: "190,0", quantidade: "1", produto: undefined } }));
});
afterEach(() => {
  vi.restoreAllMocks();
  reiniciarConectividadeParaTeste();
});

describe("avisos da sincronização", () => {
  it("mostra Sincronizando... durante o envio e Tudo sincronizado. ao terminar", async () => {
    let liberar: () => void = () => {};
    const api = servidorSincronizacao();
    const real = api.spy.getMockImplementation()!;
    api.spy.mockImplementation(async (e, i) => {
      if (String(e).includes("/operacoes")) await new Promise<void>((r) => (liberar = r));
      return real(e, i);
    });
    render(<AvisoConexao />);
    let fim: Promise<unknown> = Promise.resolve();
    act(() => {
      fim = sincronizarAgora();
    });
    expect(await screen.findByText("Sincronizando...")).toBeInTheDocument();
    await act(async () => {
      liberar();
      await fim;
    });
    await waitFor(() => expect(screen.getByText("Tudo sincronizado.")).toBeInTheDocument());
    expect(screen.queryByText("Sincronizando...")).toBeNull();
  });

  it("no primeiro uso mostra Preparando dados offline até a base chegar", async () => {
    let liberar: () => void = () => {};
    const api = servidorSincronizacao();
    const real = api.spy.getMockImplementation()!;
    api.spy.mockImplementation(async (e, i) => {
      if (String(e).includes("/base")) await new Promise<void>((r) => (liberar = r));
      return real(e, i);
    });
    render(<AvisoConexao />);
    let fim: Promise<unknown> = Promise.resolve();
    act(() => {
      fim = sincronizarAgora();
    });
    expect(await screen.findByText("Preparando dados offline")).toBeInTheDocument();
    await act(async () => {
      liberar();
      await fim;
    });
    expect(screen.queryByText("Preparando dados offline")).toBeNull();
  });

  it("depois de voltar a conexão, o aviso Sem conexão some", async () => {
    servidorSincronizacao();
    render(<AvisoConexao />);
    act(() => void window.dispatchEvent(new Event("offline")));
    expect(screen.getByText("Sem conexão")).toBeInTheDocument();
    act(() => void window.dispatchEvent(new Event("online")));
    await act(async () => {
      await sincronizarAgora();
    });
    expect(screen.queryByText("Sem conexão")).toBeNull();
    expect(screen.getByText("Tudo sincronizado.")).toBeInTheDocument();
  });
});
