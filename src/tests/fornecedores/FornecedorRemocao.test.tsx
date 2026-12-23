import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import FornecedorRemocao from "@/components/fornecedores/FornecedorRemocao";
import * as api from "@/lib/fornecedores/api";
import { forn, ok, preparar } from "./apoio";

beforeEach(preparar);

describe("FornecedorRemocao", () => {
  it("sem uso: confirma e remove (CA-4)", async () => {
    const u = userEvent.setup();
    const remover = vi.spyOn(api, "removerFornecedor").mockResolvedValue(ok(null, "Fornecedor removido."));
    const aoRemover = vi.fn();
    render(<FornecedorRemocao fornecedor={forn()} onCancelar={() => {}} onInativado={() => {}} onRemovido={aoRemover} />);
    expect(screen.getByRole("button", { name: "Remover" })).toBeInTheDocument();
    await u.click(screen.getByRole("button", { name: "Remover" }));
    await waitFor(() => expect(remover).toHaveBeenCalledWith(1));
    expect(aoRemover).toHaveBeenCalledWith("Fornecedor removido.");
  });

  it("em uso: 409 oferece Inativar e Cancelar sem remover", async () => {
    const u = userEvent.setup();
    vi.spyOn(api, "removerFornecedor").mockResolvedValue({
      ok: false, tipo: "conflito", mensagem: "Fornecedor em uso. Deseja inativá-lo?", erros: [], dados: { podeInativar: true, usos: 3 },
    });
    const inativar = vi.spyOn(api, "inativarFornecedor").mockResolvedValue(ok(forn({ ativo: false }), "Fornecedor inativado."));
    const aoInativar = vi.fn();
    render(<FornecedorRemocao fornecedor={forn({ emUso: true })} onCancelar={() => {}} onInativado={aoInativar} onRemovido={() => {}} />);
    await u.click(screen.getByRole("button", { name: "Remover" }));
    expect(await screen.findByText("Fornecedor em uso. Deseja inativá-lo?")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeInTheDocument();
    await u.click(screen.getByRole("button", { name: "Inativar" }));
    await waitFor(() => expect(inativar).toHaveBeenCalledWith(1));
    expect(aoInativar).toHaveBeenCalledWith("Fornecedor inativado.");
  });

  it("Cancelar fecha o diálogo", async () => {
    const u = userEvent.setup();
    const cancelar = vi.fn();
    render(<FornecedorRemocao fornecedor={forn()} onCancelar={cancelar} onInativado={() => {}} onRemovido={() => {}} />);
    await u.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(cancelar).toHaveBeenCalled();
  });
});
