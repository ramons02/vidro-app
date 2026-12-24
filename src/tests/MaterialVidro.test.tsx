import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import MaterialForm, { validarMaterial } from "@/components/MaterialForm";
import * as sessao from "@/lib/auth/sessao";
import * as api from "@/lib/materiais/api";

const VIDRO: api.Material = {
  id: 2,
  nome: "Temperado incolor 8mm",
  categoria: "VIDRO",
  unidade: "M2",
  preco: "380.00",
  precoAtualizadoEm: null,
  ativo: true,
  emUso: false,
  espessuraMm: 8,
  temperado: true,
};

beforeEach(() => {
  vi.restoreAllMocks();
  sessao.reiniciarParaTeste();
  vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(true);
});

describe("Espessura e Temperado no material (HU-16, FR-007)", () => {
  it("só aparecem para a categoria Vidro", async () => {
    const u = userEvent.setup();
    render(<MaterialForm onSalvo={vi.fn()} onCancelar={vi.fn()} />);
    expect(screen.queryByLabelText("Espessura (mm)")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Temperado")).not.toBeInTheDocument();
    await u.selectOptions(screen.getByLabelText("Categoria"), "VIDRO");
    expect(screen.getByLabelText("Espessura (mm)")).toBeInTheDocument();
    expect(screen.getByLabelText("Temperado")).not.toBeChecked();
    await u.selectOptions(screen.getByLabelText("Categoria"), "PERFIL");
    expect(screen.queryByLabelText("Espessura (mm)")).not.toBeInTheDocument();
  });

  it("espessura fora de 2 a 30 é recusada", () => {
    const f = { nome: "V", categoria: "VIDRO" as const, unidade: "M2" as const, preco: "10", temperado: false };
    expect(validarMaterial({ ...f, espessura: "1" }).espessuraMm).toBe("A espessura deve ser de 2 a 30 mm.");
    expect(validarMaterial({ ...f, espessura: "31" }).espessuraMm).toBe("A espessura deve ser de 2 a 30 mm.");
    expect(validarMaterial({ ...f, espessura: "30" }).espessuraMm).toBeUndefined();
    expect(validarMaterial({ ...f, espessura: "" }).espessuraMm).toBeUndefined();
  });

  it("edição mostra os valores e envia espessura e temperado", async () => {
    const u = userEvent.setup();
    const editar = vi.spyOn(api, "editarMaterial").mockResolvedValue({ ok: true, dados: VIDRO, mensagem: "Material atualizado." });
    render(<MaterialForm material={VIDRO} onSalvo={vi.fn()} onCancelar={vi.fn()} />);
    expect(screen.getByLabelText("Espessura (mm)")).toHaveValue("8");
    expect(screen.getByLabelText("Temperado")).toBeChecked();
    await u.clear(screen.getByLabelText("Espessura (mm)"));
    await u.type(screen.getByLabelText("Espessura (mm)"), "10");
    await u.click(screen.getByLabelText("Temperado"));
    await u.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() =>
      expect(editar).toHaveBeenCalledWith(2, { nome: "Temperado incolor 8mm", categoria: "VIDRO", unidade: "M2", preco: "380.00", espessuraMm: 10, temperado: false }),
    );
  });

  it("espessura inválida mostra o erro e não chama a API", async () => {
    const u = userEvent.setup();
    const editar = vi.spyOn(api, "editarMaterial");
    render(<MaterialForm material={VIDRO} onSalvo={vi.fn()} onCancelar={vi.fn()} />);
    await u.clear(screen.getByLabelText("Espessura (mm)"));
    await u.type(screen.getByLabelText("Espessura (mm)"), "1");
    await u.click(screen.getByRole("button", { name: "Salvar" }));
    expect(screen.getByText("A espessura deve ser de 2 a 30 mm.")).toBeInTheDocument();
    expect(editar).not.toHaveBeenCalled();
  });
});
