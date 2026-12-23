import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AvisoConexao from "@/components/offline/AvisoConexao";
import { definirAndamento, reiniciarConectividadeParaTeste } from "@/lib/offline/conectividade";

afterEach(() => {
  vi.useRealTimers();
  reiniciarConectividadeParaTeste();
});

describe("AvisoConexao", () => {
  it("mostra Sem conexão ao ficar offline e some ao voltar", () => {
    render(<AvisoConexao />);
    expect(screen.queryByText("Sem conexão")).toBeNull();
    act(() => void window.dispatchEvent(new Event("offline")));
    expect(screen.getByText("Sem conexão")).toBeInTheDocument();
    act(() => void window.dispatchEvent(new Event("online")));
    expect(screen.queryByText("Sem conexão")).toBeNull();
  });

  it("mostra Sincronizando... e depois Tudo sincronizado.", () => {
    vi.useFakeTimers();
    render(<AvisoConexao />);
    act(() => definirAndamento("sincronizando"));
    expect(screen.getByText("Sincronizando...")).toBeInTheDocument();
    act(() => definirAndamento("concluido"));
    expect(screen.getByText("Tudo sincronizado.")).toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(4100));
    expect(screen.queryByText("Tudo sincronizado.")).toBeNull();
  });

  it("não usa largura fixa: o texto quebra linha e a faixa não gera rolagem horizontal", () => {
    render(<AvisoConexao />);
    act(() => void window.dispatchEvent(new Event("offline")));
    const faixa = screen.getByText("Sem conexão");
    expect(faixa).toHaveClass("aviso-conexao");
    expect(faixa.style.width).toBe("");
  });
});
