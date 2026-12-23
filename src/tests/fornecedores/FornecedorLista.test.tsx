import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Fornecedores from "@/components/fornecedores/Fornecedores";
import * as api from "@/lib/fornecedores/api";
import { LISTA, ok, preparar } from "./apoio";

beforeEach(() => {
  preparar();
  vi.spyOn(api, "listarFornecedores").mockResolvedValue(ok(LISTA));
});

describe("Fornecedores: lista", () => {
  it("lista os ativos por nome com o que fornece e o prazo (CA-1)", async () => {
    render(<Fornecedores />);
    await screen.findByText("Zeta Ferragens");
    const nomes = screen.getAllByRole("listitem").map((li) => li.querySelector(".t")?.textContent);
    expect(nomes).toEqual(["Alfa Alumínio", "Vidros Exemplo Têmpera", "Zeta Ferragens"]);
    const li = screen.getByText("Zeta Ferragens").closest("li") as HTMLElement;
    expect(li).toHaveTextContent("Ferragem, Acessório");
    expect(li).toHaveTextContent("Roldanas");
    expect(li).toHaveTextContent("Prazo: 3 dias");
    expect(screen.getByText("Vidros Exemplo Têmpera").closest("li")).toHaveTextContent("Prazo: 5 dias");
  });

  it("singular para 1 dia", async () => {
    vi.spyOn(api, "listarFornecedores").mockResolvedValue(ok([{ ...LISTA[1], prazoMedioDias: 1 }]));
    render(<Fornecedores />);
    expect(await screen.findByText(/Prazo: 1 dia$/)).toBeInTheDocument();
  });

  it("estado vazio com o botão Novo fornecedor", async () => {
    vi.spyOn(api, "listarFornecedores").mockResolvedValue(ok([]));
    render(<Fornecedores />);
    expect(await screen.findByText("Nenhum fornecedor cadastrado.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Novo fornecedor" })).toBeInTheDocument();
  });

  it("mostra inativos só pelo filtro, com Reativar", async () => {
    const u = userEvent.setup();
    const reativar = vi.spyOn(api, "reativarFornecedor").mockResolvedValue(ok(LISTA[3], "Fornecedor reativado."));
    render(<Fornecedores />);
    await screen.findByText("Zeta Ferragens");
    expect(screen.queryByText("Antigo Vidros")).not.toBeInTheDocument();
    await u.click(screen.getByLabelText("Mostrar inativos"));
    const li = screen.getByText("Antigo Vidros").closest("li") as HTMLElement;
    expect(li).toHaveTextContent("Inativo");
    await u.click(li.querySelector("button.reativar") as HTMLElement);
    expect(reativar).toHaveBeenCalledWith(4);
  });

  it("ícone de WhatsApp abre wa.me com 55 e os dígitos; sem WhatsApp fica desabilitado (FR-014)", async () => {
    render(<Fornecedores />);
    await screen.findByText("Zeta Ferragens");
    const link = screen.getByRole("link", { name: "Chamar Vidros Exemplo Têmpera no WhatsApp" });
    expect(link).toHaveAttribute("href", "https://wa.me/5531900000000");
    expect(link).toHaveAttribute("target", "_blank");
    const sem = screen.getByText("Zeta Ferragens").closest("li")!.querySelector("button.wa");
    expect(sem).toBeDisabled();
  });

  it("falha de rede mostra aviso e Tentar de novo", async () => {
    vi.spyOn(api, "listarFornecedores").mockResolvedValue({ ok: false, tipo: "rede", mensagem: "Esta ação precisa de conexão.", erros: [] });
    render(<Fornecedores />);
    expect(await screen.findByText(/Tentar de novo/)).toBeInTheDocument();
  });
});
