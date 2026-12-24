import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ItemEstoqueForm from "@/components/estoque/ItemEstoqueForm";
import * as api from "@/lib/estoque/api";
import * as materiais from "@/lib/materiais/api";
import { item, ok, preparar } from "./apoio";

const mat = (id: number, nome: string, p: Partial<materiais.Material> = {}): materiais.Material => ({
  id, nome, categoria: "PERFIL", unidade: "BARRA", preco: "10.00", precoAtualizadoEm: null, ativo: true, emUso: false, ...p,
});

beforeEach(() => {
  preparar();
  vi.spyOn(materiais, "listarMateriais").mockResolvedValue(
    ok([mat(10, "Já no estoque"), mat(11, "Vidro novo", { categoria: "VIDRO", unidade: "M2" }), mat(12, "Roldana", { unidade: "UN" }), mat(13, "Material inativo", { ativo: false })]),
  );
});

describe("ItemEstoqueForm: adicionar", () => {
  it("oferece só materiais ativos que ainda não estão no estoque", async () => {
    render(<ItemEstoqueForm ocupados={[10]} onSalvo={() => {}} onCancelar={() => {}} onInativadoOuReativado={() => {}} />);
    const select = await screen.findByLabelText("Material");
    const nomes = Array.from(select.querySelectorAll("option")).map((o) => o.textContent);
    expect(nomes).toEqual(["Escolha o material", "Roldana (un)", "Vidro novo (m²)"]);
  });

  it("adiciona com o mínimo em vírgula decimal", async () => {
    const u = userEvent.setup();
    const adicionar = vi.spyOn(api, "adicionarItem").mockResolvedValue(ok(item(), "Item adicionado ao estoque."));
    const onSalvo = vi.fn();
    render(<ItemEstoqueForm ocupados={[]} onSalvo={onSalvo} onCancelar={() => {}} onInativadoOuReativado={() => {}} />);
    await u.selectOptions(await screen.findByLabelText("Material"), "11");
    await u.type(screen.getByLabelText("Estoque mínimo"), "2,5");
    await u.click(screen.getByRole("button", { name: "Adicionar" }));
    await waitFor(() => expect(onSalvo).toHaveBeenCalled());
    expect(adicionar).toHaveBeenCalledWith(11, "2.5");
  });

  it("sem material escolhido pede a escolha", async () => {
    const u = userEvent.setup();
    const adicionar = vi.spyOn(api, "adicionarItem");
    render(<ItemEstoqueForm ocupados={[]} onSalvo={() => {}} onCancelar={() => {}} onInativadoOuReativado={() => {}} />);
    await screen.findByLabelText("Material");
    await u.click(screen.getByRole("button", { name: "Adicionar" }));
    expect(screen.getByText("Escolha o material.")).toBeInTheDocument();
    expect(adicionar).not.toHaveBeenCalled();
  });

  it("material duplicado mostra a mensagem da API", async () => {
    const u = userEvent.setup();
    vi.spyOn(api, "adicionarItem").mockResolvedValue({ ok: false, tipo: "conflito", mensagem: "Este material já está no estoque.", erros: [] });
    render(<ItemEstoqueForm ocupados={[]} onSalvo={() => {}} onCancelar={() => {}} onInativadoOuReativado={() => {}} />);
    await u.selectOptions(await screen.findByLabelText("Material"), "12");
    await u.type(screen.getByLabelText("Estoque mínimo"), "1");
    await u.click(screen.getByRole("button", { name: "Adicionar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Este material já está no estoque.");
  });

  it("mínimo fracionado em unidade inteira é recusado no aparelho", async () => {
    const u = userEvent.setup();
    const adicionar = vi.spyOn(api, "adicionarItem");
    render(<ItemEstoqueForm ocupados={[]} onSalvo={() => {}} onCancelar={() => {}} onInativadoOuReativado={() => {}} />);
    await u.selectOptions(await screen.findByLabelText("Material"), "12");
    await u.type(screen.getByLabelText("Estoque mínimo"), "1,5");
    await u.click(screen.getByRole("button", { name: "Adicionar" }));
    expect(screen.getByText("Esta unidade aceita apenas quantidades inteiras.")).toBeInTheDocument();
    expect(adicionar).not.toHaveBeenCalled();
  });
});

describe("ItemEstoqueForm: item existente", () => {
  it("altera o mínimo", async () => {
    const u = userEvent.setup();
    const alterar = vi.spyOn(api, "alterarMinimo").mockResolvedValue(ok(item({ quantidadeMinima: "8.000" }), "Item atualizado."));
    const onSalvo = vi.fn();
    render(<ItemEstoqueForm item={item()} ocupados={[]} onSalvo={onSalvo} onCancelar={() => {}} onInativadoOuReativado={() => {}} />);
    const campo = screen.getByLabelText("Estoque mínimo");
    expect(campo).toHaveValue("6");
    await u.clear(campo);
    await u.type(campo, "8");
    await u.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(onSalvo).toHaveBeenCalled());
    expect(alterar).toHaveBeenCalledWith(1, "8");
  });

  it("inativar pede confirmação e preserva o histórico", async () => {
    const u = userEvent.setup();
    const inativar = vi.spyOn(api, "inativarItem").mockResolvedValue(ok(null, "ok"));
    const aoMudar = vi.fn();
    render(<ItemEstoqueForm item={item()} ocupados={[]} onSalvo={() => {}} onCancelar={() => {}} onInativadoOuReativado={aoMudar} />);
    await u.click(screen.getByRole("button", { name: "Inativar item" }));
    expect(screen.getByText(/movimentos continuam guardados/)).toBeInTheDocument();
    expect(inativar).not.toHaveBeenCalled();
    await u.click(screen.getByRole("button", { name: "Confirmar" }));
    await waitFor(() => expect(aoMudar).toHaveBeenCalledWith("Item inativado."));
    expect(inativar).toHaveBeenCalledWith(1);
  });

  it("item inativo oferece reativar", async () => {
    const u = userEvent.setup();
    const reativar = vi.spyOn(api, "reativarItem").mockResolvedValue(ok(null, "ok"));
    const aoMudar = vi.fn();
    render(<ItemEstoqueForm item={item({ ativo: false })} ocupados={[]} onSalvo={() => {}} onCancelar={() => {}} onInativadoOuReativado={aoMudar} />);
    await u.click(screen.getByRole("button", { name: "Reativar item" }));
    await waitFor(() => expect(aoMudar).toHaveBeenCalledWith("Item reativado."));
    expect(reativar).toHaveBeenCalledWith(1);
  });
});
