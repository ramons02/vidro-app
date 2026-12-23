import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import FornecedorSelect from "@/components/fornecedores/FornecedorSelect";
import MaterialForm from "@/components/MaterialForm";
import * as api from "@/lib/fornecedores/api";
import * as mat from "@/lib/materiais/api";
import { LISTA, ok, preparar } from "./apoio";

beforeEach(() => {
  preparar();
  vi.spyOn(api, "listarFornecedores").mockResolvedValue(ok(LISTA));
});

describe("FornecedorSelect", () => {
  it("lista só ativos, com Sem fornecedor", async () => {
    render(<FornecedorSelect valor={null} onChange={() => {}} />);
    await screen.findByRole("option", { name: "Zeta Ferragens" });
    const rotulos = screen.getAllByRole("option").map((o) => o.textContent);
    expect(rotulos).toEqual(["Sem fornecedor", "Alfa Alumínio", "Vidros Exemplo Têmpera", "Zeta Ferragens"]);
  });

  it("vínculo com fornecedor inativo mostra o nome com (inativo)", async () => {
    render(<FornecedorSelect valor={4} atual={{ id: 4, nome: "Antigo Vidros", ativo: false }} onChange={() => {}} />);
    expect(await screen.findByRole("option", { name: "Antigo Vidros (inativo)" })).toBeInTheDocument();
    expect(screen.getByLabelText("Fornecedor")).toHaveValue("4");
  });

  it("avisa a escolha e o Sem fornecedor", async () => {
    const u = userEvent.setup();
    const aoMudar = vi.fn();
    render(<FornecedorSelect valor={1} onChange={aoMudar} />);
    await screen.findByRole("option", { name: "Zeta Ferragens" });
    await u.selectOptions(screen.getByLabelText("Fornecedor"), "2");
    expect(aoMudar).toHaveBeenLastCalledWith(2);
    await u.selectOptions(screen.getByLabelText("Fornecedor"), "");
    expect(aoMudar).toHaveBeenLastCalledWith(null);
  });
});

describe("MaterialForm com fornecedor (CA-3)", () => {
  const M: mat.Material = {
    id: 7, nome: "Roldana", categoria: "FERRAGEM", unidade: "UN", preco: "28.00",
    precoAtualizadoEm: null, ativo: true, emUso: false, fornecedorId: 2, fornecedorNome: "Zeta Ferragens", fornecedorAtivo: true,
  };

  it("envia o fornecedor escolhido", async () => {
    const u = userEvent.setup();
    const editar = vi.spyOn(mat, "editarMaterial").mockResolvedValue(ok(M));
    render(<MaterialForm material={{ ...M, fornecedorId: null, fornecedorNome: null, fornecedorAtivo: null }} onSalvo={() => {}} onCancelar={() => {}} />);
    await screen.findByRole("option", { name: "Zeta Ferragens" });
    await u.selectOptions(screen.getByLabelText("Fornecedor"), "2");
    await u.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(editar).toHaveBeenCalled());
    expect(editar.mock.calls[0][1]).toMatchObject({ fornecedorId: 2 });
  });

  it("Sem fornecedor desfaz o vínculo (envia nulo)", async () => {
    const u = userEvent.setup();
    const editar = vi.spyOn(mat, "editarMaterial").mockResolvedValue(ok(M));
    render(<MaterialForm material={M} onSalvo={() => {}} onCancelar={() => {}} />);
    await screen.findByRole("option", { name: "Alfa Alumínio" });
    expect(screen.getByLabelText("Fornecedor")).toHaveValue("2");
    await u.selectOptions(screen.getByLabelText("Fornecedor"), "");
    await u.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(editar).toHaveBeenCalled());
    expect(editar.mock.calls[0][1]).toMatchObject({ fornecedorId: null });
  });
});
