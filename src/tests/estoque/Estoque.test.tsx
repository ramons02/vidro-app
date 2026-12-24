import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Estoque from "@/components/estoque/Estoque";
import * as api from "@/lib/estoque/api";
import { LISTA, ok, preparar, item } from "./apoio";

beforeEach(() => {
  preparar();
  vi.spyOn(api, "listarEstoque").mockResolvedValue(ok(LISTA));
});

describe("Estoque (tela)", () => {
  it("lista só os ativos por nome e conta os baixos ativos", async () => {
    render(<Estoque />);
    await screen.findByText("Silicone neutro");
    const nomes = screen.getAllByRole("listitem").map((li) => li.querySelector(".t")?.textContent);
    expect(nomes).toEqual(["Perfil travessa Suprema 25 (6 m)", "Silicone neutro", "Vidro incolor 8 mm"]);
    expect(screen.getByRole("status")).toHaveTextContent("Atenção: 1 item abaixo do estoque mínimo");
  });

  it("busca sem acento e filtro de baixos", async () => {
    const u = userEvent.setup();
    render(<Estoque />);
    await screen.findByText("Silicone neutro");
    await u.type(screen.getByLabelText("Buscar item"), "PERFIL");
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    await u.clear(screen.getByLabelText("Buscar item"));
    await u.click(screen.getByLabelText("Somente itens baixos"));
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByText("Perfil travessa Suprema 25 (6 m)")).toBeInTheDocument();
  });

  it("mostrar inativos inclui o inativo com Inativo, sem contar no aviso", async () => {
    const u = userEvent.setup();
    render(<Estoque />);
    await screen.findByText("Silicone neutro");
    await u.click(screen.getByLabelText("Mostrar inativos"));
    expect(screen.getByText("Roldana antiga")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("1 item abaixo");
  });

  it("registrar um movimento atualiza a lista", async () => {
    const u = userEvent.setup();
    const reg = vi.spyOn(api, "registrarMovimento").mockResolvedValue(ok(item({ quantidade: "14.000", baixo: false }), "Movimento registrado."));
    render(<Estoque />);
    await u.click(await screen.findByRole("button", { name: "Abrir Perfil travessa Suprema 25 (6 m)" }));
    await u.click(screen.getByRole("button", { name: "Registrar movimento" }));
    await u.type(screen.getByLabelText("Quantidade"), "10");
    vi.mocked(api.listarEstoque).mockResolvedValue(ok([item({ quantidade: "14.000", baixo: false })]));
    await u.click(screen.getByRole("button", { name: "Registrar" }));
    await waitFor(() => expect(reg).toHaveBeenCalled());
    const li = await screen.findByText("14 barra");
    expect(li).toBeInTheDocument();
    expect(screen.queryByText(/abaixo do estoque mínimo/)).not.toBeInTheDocument();
  });

  it("sem conexão avisa e desabilita adicionar item", async () => {
    vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    render(<Estoque />);
    expect(await screen.findByText("Sem conexão. O estoque exige conexão.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Adicionar item" })).toBeDisabled();
    expect(api.listarEstoque).not.toHaveBeenCalled();
  });

  it("falha ao carregar mostra erro com tentar de novo", async () => {
    vi.spyOn(api, "listarEstoque").mockResolvedValue({ ok: false, tipo: "erro", mensagem: "Não foi possível carregar o estoque. Tente novamente.", erros: [] });
    render(<Estoque />);
    const alerta = await screen.findByRole("alert");
    expect(within(alerta).getByRole("button", { name: "Tentar de novo" })).toBeInTheDocument();
  });
});
