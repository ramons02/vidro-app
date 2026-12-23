import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ListaOrcamentos from "@/components/orcamento/ListaOrcamentos";
import * as sessao from "@/lib/auth/sessao";
import { filtrarLista, numeroDaBusca } from "@/lib/orcamentos/busca";
import { apiListaFalsa, LISTA } from "./apoioLista";

vi.mock("next/link", () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

beforeEach(() => vi.spyOn(sessao, "obterToken").mockReturnValue("jwt"));
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("Normalização da busca (FR-003, SC-006)", () => {
  it("número com e sem # e zeros à esquerda", () => {
    expect(numeroDaBusca("148")).toBe(148);
    expect(numeroDaBusca("0148")).toBe(148);
    expect(numeroDaBusca("#0148")).toBe(148);
    expect(numeroDaBusca("maria")).toBeNull();
  });

  it("encontra por cliente sem caixa nem acento e por número", () => {
    const nomes = (b: string) => filtrarLista(LISTA, "TODOS", b).map((r) => r.numero);
    expect(nomes("maria")).toEqual([148]);
    expect(nomes("María")).toEqual([148]);
    expect(nomes("joao")).toEqual([150]);
    expect(nomes("148")).toEqual([148]);
    expect(nomes("#0148")).toEqual([148]);
    expect(nomes("zzz")).toEqual([]);
  });

  it("combina o filtro de status com a busca", () => {
    expect(filtrarLista(LISTA, "ENVIADO", "").map((r) => r.numero)).toEqual([148]);
    expect(filtrarLista(LISTA, "APROVADO", "maria")).toEqual([]);
  });
});

describe("Filtros e busca na tela (CA-2, CA-3, FR-014)", () => {
  it("o filtro Enviado manda status=ENVIADO e mostra só os enviados", async () => {
    const { pedidos } = apiListaFalsa();
    render(<ListaOrcamentos />);
    await screen.findAllByRole("listitem");
    await userEvent.click(screen.getByRole("button", { name: "Enviado" }));
    expect(await screen.findByText("Maria Fernandes")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(pedidos.at(-1)!.params.get("status")).toBe("ENVIADO");
    expect(screen.getByRole("button", { name: "Enviado" })).toHaveAttribute("aria-pressed", "true");
  });

  it("oferece Todos, Rascunho, Enviado, Aprovado e Recusado", async () => {
    apiListaFalsa();
    render(<ListaOrcamentos />);
    await screen.findAllByRole("listitem");
    for (const n of ["Todos", "Rascunho", "Enviado", "Aprovado", "Recusado"]) {
      expect(screen.getByRole("button", { name: n })).toBeInTheDocument();
    }
  });

  it("espera 300 ms depois da última tecla antes de consultar a API", async () => {
    const { pedidos } = apiListaFalsa();
    render(<ListaOrcamentos />);
    await screen.findAllByRole("listitem");
    vi.useFakeTimers();
    const antes = pedidos.length;
    const campo = screen.getByLabelText("Buscar orçamento");
    fireEvent.change(campo, { target: { value: "m" } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });
    fireEvent.change(campo, { target: { value: "mar" } });
    expect(pedidos.length).toBe(antes);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(299);
    });
    expect(pedidos.length).toBe(antes);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2);
    });
    expect(pedidos.length).toBe(antes + 1);
    expect(pedidos.at(-1)!.params.get("busca")).toBe("mar");
    vi.useRealTimers();
    expect(await screen.findByText("Maria Fernandes")).toBeInTheDocument();
  });

  it("busca por número com # chega à API e acha o orçamento", async () => {
    apiListaFalsa();
    render(<ListaOrcamentos />);
    await screen.findAllByRole("listitem");
    await userEvent.type(screen.getByLabelText("Buscar orçamento"), "#0148");
    expect(await screen.findByText("Maria Fernandes")).toBeInTheDocument();
    await vi.waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(1));
  });
});
