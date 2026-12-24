import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import HistoricoMovimentos from "@/components/estoque/HistoricoMovimentos";
import * as api from "@/lib/estoque/api";
import { item, mov, ok, preparar } from "./apoio";

beforeEach(preparar);

describe("HistoricoMovimentos (FR-010)", () => {
  it("lista na ordem recebida com data, tipo, quantidade e saldo após", async () => {
    vi.spyOn(api, "historicoMovimentos").mockResolvedValue(
      ok([
        mov({ id: 9, tipo: "SAIDA", quantidade: "2.000", saldoApos: "8.000", dataMovimento: "2026-12-23" }),
        mov({ id: 8, tipo: "ENTRADA", quantidade: "10.000", saldoApos: "10.000", dataMovimento: "2026-12-22", observacao: null }),
      ]),
    );
    render(<HistoricoMovimentos item={item()} onFechar={() => {}} />);
    const itens = await screen.findAllByRole("listitem");
    expect(itens).toHaveLength(2);
    expect(itens[0]).toHaveTextContent("23/12/2026");
    expect(itens[0]).toHaveTextContent("Saída");
    expect(itens[0]).toHaveTextContent("2 barra");
    expect(itens[0]).toHaveTextContent("Saldo: 8 barra");
    expect(itens[0]).toHaveTextContent("Obra exemplo");
    expect(itens[1]).toHaveTextContent("Entrada");
    expect(itens[1]).toHaveTextContent("22/12/2026");
  });

  it("sem movimentos mostra a mensagem", async () => {
    vi.spyOn(api, "historicoMovimentos").mockResolvedValue(ok([]));
    render(<HistoricoMovimentos item={item()} onFechar={() => {}} />);
    expect(await screen.findByText("Nenhum movimento registrado.")).toBeInTheDocument();
  });

  it("pagina de 50 em 50 com Ver mais", async () => {
    const u = userEvent.setup();
    const pagina1 = Array.from({ length: 50 }, (_, i) => mov({ id: 100 - i }));
    const chamar = vi
      .spyOn(api, "historicoMovimentos")
      .mockResolvedValueOnce(ok(pagina1))
      .mockResolvedValueOnce(ok([mov({ id: 1 })]));
    render(<HistoricoMovimentos item={item()} onFechar={() => {}} />);
    await screen.findAllByRole("listitem");
    expect(chamar).toHaveBeenCalledWith(1, 1, 50);
    await u.click(screen.getByRole("button", { name: "Ver mais" }));
    await waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(51));
    expect(chamar).toHaveBeenLastCalledWith(1, 2, 50);
    expect(screen.queryByRole("button", { name: "Ver mais" })).not.toBeInTheDocument();
  });

  it("falha mostra a mensagem", async () => {
    vi.spyOn(api, "historicoMovimentos").mockResolvedValue({ ok: false, tipo: "erro", mensagem: "Não foi possível carregar o histórico. Tente novamente.", erros: [] });
    render(<HistoricoMovimentos item={item()} onFechar={() => {}} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível carregar o histórico.");
  });
});
