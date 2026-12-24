import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Fornecedores from "@/components/fornecedores/Fornecedores";
import * as api from "@/lib/fornecedores/api";
import { forn, ok, preparar } from "../fornecedores/apoio";

vi.mock("next/link", () => ({ default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => <a href={href} {...r}>{children}</a> }));

const mascarada = forn({ id: 1, telefone: undefined, whatsapp: undefined, telefoneFormatado: undefined, whatsappFormatado: undefined, telefoneMascarado: "(31) ****-4444", whatsappMascarado: "(31) *****-0000" });
const completa = forn({ id: 1 });

beforeEach(() => {
  preparar();
  vi.spyOn(api, "listarFornecedores").mockResolvedValue(ok([mascarada]));
});

describe("fornecedores: contato mascarado na lista, completo no detalhe (FR-007)", () => {
  it("a lista mostra só o contato mascarado", async () => {
    render(<Fornecedores />);
    await screen.findByText("Vidros Exemplo Têmpera");
    expect(screen.getByText(/\(31\) \*\*\*\*-4444/)).toBeInTheDocument();
    expect(document.body.textContent).not.toContain("3333-4444");
    expect(document.body.textContent).not.toContain("31900000000");
  });

  it("o detalhe busca o cadastro completo e oferece abrir o WhatsApp", async () => {
    const u = userEvent.setup();
    const buscar = vi.spyOn(api, "buscarFornecedor").mockResolvedValue(ok(completa));
    render(<Fornecedores />);
    await u.click(await screen.findByRole("button", { name: "Abrir Vidros Exemplo Têmpera" }));
    expect(await screen.findByText(/\(31\) 90000-0000/)).toBeInTheDocument();
    expect(buscar).toHaveBeenCalledWith(1);
    expect(screen.getByRole("link", { name: "Chamar Vidros Exemplo Têmpera no WhatsApp" })).toHaveAttribute("href", "https://wa.me/5531900000000");
  });

  it("a edição carrega o telefone completo antes de liberar o salvamento", async () => {
    const u = userEvent.setup();
    vi.spyOn(api, "buscarFornecedor").mockResolvedValue(ok(completa));
    render(<Fornecedores />);
    await u.click(await screen.findByRole("button", { name: "Abrir Vidros Exemplo Têmpera" }));
    await u.click(await screen.findByRole("button", { name: "Editar" }));
    await waitFor(() => expect(screen.getByLabelText("Telefone")).toHaveValue("(31) 3333-4444"));
    expect(screen.getByRole("button", { name: "Salvar" })).toBeEnabled();
  });

  it("se o cadastro completo não carregar, não deixa salvar para não apagar o contato", async () => {
    const u = userEvent.setup();
    vi.spyOn(api, "buscarFornecedor")
      .mockResolvedValueOnce(ok(completa))
      .mockResolvedValue({ ok: false, tipo: "erro", mensagem: "Não foi possível carregar os fornecedores. Tente novamente.", erros: [] });
    render(<Fornecedores />);
    await u.click(await screen.findByRole("button", { name: "Abrir Vidros Exemplo Têmpera" }));
    await u.click(await screen.findByRole("button", { name: "Editar" }));
    expect(await screen.findByText(/Não foi possível carregar os fornecedores/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Salvar" })).toBeDisabled();
  });

  it("depois de editar com documentos emitidos, avisa a quantidade (FR-019)", async () => {
    const u = userEvent.setup();
    vi.spyOn(api, "buscarFornecedor").mockResolvedValue(ok(completa));
    vi.spyOn(api, "editarFornecedor").mockResolvedValue(ok({ ...mascarada, documentosJaEmitidos: 1 }, "Fornecedor atualizado."));
    render(<Fornecedores />);
    await u.click(await screen.findByRole("button", { name: "Abrir Vidros Exemplo Têmpera" }));
    await u.click(await screen.findByRole("button", { name: "Editar" }));
    await waitFor(() => expect(screen.getByLabelText("Telefone")).toHaveValue("(31) 3333-4444"));
    await u.click(screen.getByRole("button", { name: "Salvar" }));
    const aviso = await screen.findByRole("status", { name: "Aviso de correção" });
    expect(aviso).toHaveTextContent("Há 1 documento já emitido");
  });
});
