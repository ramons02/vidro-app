import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ConfirmarInativar from "@/components/linhas/ConfirmarInativar";
import ListaLinhas from "@/components/linhas/ListaLinhas";
import * as sessao from "@/lib/auth/sessao";
import * as api from "@/lib/linhas/api";
import type { LinhaAluminio } from "@/lib/linhas/tipos";

function linha(p: Partial<LinhaAluminio>): LinhaAluminio {
  return {
    id: 1,
    nome: "Suprema 25",
    precoMetro: "38.00",
    trespasseCm: "3.0",
    descontoAlturaCm: "4.0",
    ativo: true,
    dataHoraCriacao: "2026-12-23T10:00:00-03:00",
    dataHoraAtualizacao: "2026-12-23T10:00:00-03:00",
    ...p,
  };
}

const LISTA = [
  linha({ id: 1 }),
  linha({ id: 2, nome: "Gold 30", precoMetro: "1234.50", trespasseCm: "2.5", descontoAlturaCm: "0.0" }),
  linha({ id: 3, nome: "Antiga 20", ativo: false }),
];

function ok<T>(dados: T, mensagem = "ok"): api.Resultado<T> {
  return { ok: true, dados, mensagem };
}

const cartao = (nome: string) => screen.getByRole("article", { name: nome });

beforeEach(() => {
  vi.restoreAllMocks();
  sessao.reiniciarParaTeste();
  vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(true);
  vi.spyOn(api, "listarLinhas").mockResolvedValue(ok(LISTA));
});

describe("ConfirmarInativar", () => {
  it("mostra o texto da spec com os botões Inativar e Cancelar (FR-009)", async () => {
    const u = userEvent.setup();
    const onInativar = vi.fn();
    const onCancelar = vi.fn();
    render(<ConfirmarInativar nome="Suprema 25" ocupado={false} onInativar={onInativar} onCancelar={onCancelar} />);
    expect(
      screen.getByText(
        "Esta linha pode estar em uso. Para não perder orçamentos e tipologias, ela será inativada em vez de excluída.",
      ),
    ).toBeInTheDocument();
    await u.click(screen.getByRole("button", { name: "Inativar" }));
    await u.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(onInativar).toHaveBeenCalled();
    expect(onCancelar).toHaveBeenCalled();
  });
});

describe("ListaLinhas", () => {
  it("lista as ativas em ordem com preço, trespasse e desconto em cm (CA-1)", async () => {
    render(<ListaLinhas />);
    await screen.findByRole("article", { name: "Gold 30" });
    const nomes = screen.getAllByRole("article").map((a) => a.getAttribute("aria-label"));
    expect(nomes).toEqual(["Gold 30", "Suprema 25"]);
    expect(within(cartao("Gold 30")).getByText("R$ 1.234,50")).toBeInTheDocument();
    expect(within(cartao("Gold 30")).getByText("2,5 cm")).toBeInTheDocument();
    expect(within(cartao("Gold 30")).getByText("0,0 cm")).toBeInTheDocument();
    expect(within(cartao("Suprema 25")).getByText("R$ 38,00")).toBeInTheDocument();
    expect(within(cartao("Suprema 25")).getByText("3,0 cm")).toBeInTheDocument();
    expect(within(cartao("Suprema 25")).getByText("4,0 cm")).toBeInTheDocument();
    expect(screen.queryByRole("article", { name: "Antiga 20" })).not.toBeInTheDocument();
  });

  it("lista vazia mostra a orientação", async () => {
    vi.spyOn(api, "listarLinhas").mockResolvedValue(ok([]));
    render(<ListaLinhas />);
    expect(await screen.findByText("Nenhuma linha cadastrada. Toque em Nova linha para começar.")).toBeInTheDocument();
  });

  it("Remover abre a confirmação, Inativar alterna a situação e Cancelar desiste (CA-5)", async () => {
    const u = userEvent.setup();
    const alternar = vi.spyOn(api, "alternarLinha").mockResolvedValue(ok(linha({ id: 1, ativo: false }), "Linha inativada."));
    render(<ListaLinhas />);
    await screen.findByRole("article", { name: "Gold 30" });
    await u.click(screen.getByRole("button", { name: "Remover Suprema 25" }));
    await u.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(alternar).not.toHaveBeenCalled();
    await u.click(screen.getByRole("button", { name: "Remover Suprema 25" }));
    await u.click(screen.getByRole("button", { name: "Inativar" }));
    await waitFor(() => expect(alternar).toHaveBeenCalledWith(1));
    await waitFor(() => expect(api.listarLinhas).toHaveBeenCalledTimes(2));
  });

  it("Mostrar inativas exibe a linha com Reativar (CA-5)", async () => {
    const u = userEvent.setup();
    const alternar = vi.spyOn(api, "alternarLinha").mockResolvedValue(ok(linha({ id: 3 }), "Linha reativada."));
    render(<ListaLinhas />);
    await screen.findByRole("article", { name: "Gold 30" });
    await u.click(screen.getByRole("checkbox", { name: "Mostrar inativas" }));
    expect(within(cartao("Antiga 20")).getByText("Inativa")).toBeInTheDocument();
    await u.click(screen.getByRole("button", { name: "Reativar Antiga 20" }));
    await waitFor(() => expect(alternar).toHaveBeenCalledWith(3));
  });

  it("nova linha e edição abrem o formulário certo", async () => {
    const u = userEvent.setup();
    render(<ListaLinhas />);
    await screen.findByRole("article", { name: "Gold 30" });
    await u.click(screen.getByRole("button", { name: "+ Nova linha" }));
    expect(screen.getByRole("form", { name: "Nova linha" })).toBeInTheDocument();
    await u.click(screen.getByRole("button", { name: "Cancelar" }));
    await u.click(screen.getByRole("button", { name: "Editar Gold 30" }));
    expect(screen.getByRole("form", { name: "Editar linha" })).toBeInTheDocument();
    expect(screen.getByLabelText("Preço por metro (R$)")).toHaveValue("1234,50");
  });

  it("sem conexão: lista carregada segue visível, alterar avisa e não chama a API (FR-012)", async () => {
    const u = userEvent.setup();
    const alternar = vi.spyOn(api, "alternarLinha");
    render(<ListaLinhas />);
    await screen.findByRole("article", { name: "Gold 30" });
    vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    await u.click(screen.getByRole("button", { name: "Remover Gold 30" }));
    await u.click(screen.getByRole("button", { name: "Inativar" }));
    expect(screen.getAllByText("Sem conexão. Conecte-se para alterar as linhas.").length).toBeGreaterThan(0);
    expect(alternar).not.toHaveBeenCalled();
  });

  it("sem conexão e sem dados avisa que precisa conectar para ver", async () => {
    vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    render(<ListaLinhas />);
    expect(await screen.findByText("Sem conexão. Conecte-se para ver as linhas.")).toBeInTheDocument();
    expect(api.listarLinhas).not.toHaveBeenCalled();
  });
});
