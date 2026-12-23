import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import FormularioLinha from "@/components/linhas/FormularioLinha";
import { validarLinha } from "@/components/linhas/validarLinha";
import * as sessao from "@/lib/auth/sessao";
import * as api from "@/lib/linhas/api";
import type { LinhaAluminio } from "@/lib/linhas/tipos";

const LINHA: LinhaAluminio = {
  id: 3,
  nome: "Suprema 25",
  precoMetro: "38.00",
  trespasseCm: "3.0",
  descontoAlturaCm: "4.0",
  descontoVidroLarguraCm: "6.0",
  descontoVidroAlturaCm: "7.0",
  ativo: true,
  dataHoraCriacao: "2026-12-23T10:00:00-03:00",
  dataHoraAtualizacao: "2026-12-23T10:00:00-03:00",
};

const base = { nome: "Gold", precoMetro: "52", trespasseCm: "3", descontoAlturaCm: "4", descontoVidroLarguraCm: "", descontoVidroAlturaCm: "" };

beforeEach(() => {
  vi.restoreAllMocks();
  sessao.reiniciarParaTeste();
  vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(true);
});

describe("Folgas de vidro da linha (HU-16, FR-004)", () => {
  it("são opcionais: vazias não vão no pedido", () => {
    const r = validarLinha(base);
    expect(r.dados).toEqual({ nome: "Gold", precoMetro: "52.00", trespasseCm: "3.0", descontoAlturaCm: "4.0" });
  });

  it("aceita zero e uma casa decimal, com vírgula", () => {
    const r = validarLinha({ ...base, descontoVidroLarguraCm: "6,5", descontoVidroAlturaCm: "0" });
    expect(r.dados?.descontoVidroLarguraCm).toBe("6.5");
    expect(r.dados?.descontoVidroAlturaCm).toBe("0.0");
  });

  it("recusa negativo com a mensagem da API e mais de uma casa", () => {
    const r = validarLinha({ ...base, descontoVidroLarguraCm: "-1", descontoVidroAlturaCm: "6,55" });
    expect(r.erros.descontoVidroLarguraCm).toBe("O desconto de vidro não pode ser negativo.");
    expect(r.erros.descontoVidroAlturaCm).toBe("Valor fora do limite permitido.");
  });

  it("o formulário mostra os dois campos preenchidos na edição e envia os valores", async () => {
    const u = userEvent.setup();
    const editar = vi.spyOn(api, "editarLinha").mockResolvedValue({ ok: true, dados: LINHA, mensagem: "Linha atualizada." });
    render(<FormularioLinha linha={LINHA} existentes={[]} onSalvo={vi.fn()} onCancelar={vi.fn()} />);
    expect(screen.getByLabelText("Desconto do vidro na largura da folha (cm)")).toHaveValue("6,0");
    expect(screen.getByLabelText("Desconto do vidro na altura da folha (cm)")).toHaveValue("7,0");
    await u.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() =>
      expect(editar).toHaveBeenCalledWith(3, {
        nome: "Suprema 25",
        precoMetro: "38.00",
        trespasseCm: "3.0",
        descontoAlturaCm: "4.0",
        descontoVidroLarguraCm: "6.0",
        descontoVidroAlturaCm: "7.0",
      }),
    );
  });

  it("esvaziar um campo guardado envia nulo para apagá-lo", async () => {
    const u = userEvent.setup();
    const editar = vi.spyOn(api, "editarLinha").mockResolvedValue({ ok: true, dados: LINHA, mensagem: "Linha atualizada." });
    render(<FormularioLinha linha={LINHA} existentes={[]} onSalvo={vi.fn()} onCancelar={vi.fn()} />);
    await u.clear(screen.getByLabelText("Desconto do vidro na largura da folha (cm)"));
    await u.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(editar).toHaveBeenCalled());
    expect(editar.mock.calls[0][1]).toMatchObject({ descontoVidroLarguraCm: null, descontoVidroAlturaCm: "7.0" });
  });

  it("valor negativo no formulário mostra o erro e não chama a API", async () => {
    const u = userEvent.setup();
    const editar = vi.spyOn(api, "editarLinha");
    render(<FormularioLinha linha={LINHA} existentes={[]} onSalvo={vi.fn()} onCancelar={vi.fn()} />);
    const campo = screen.getByLabelText("Desconto do vidro na altura da folha (cm)");
    await u.clear(campo);
    await u.type(campo, "-2");
    await u.click(screen.getByRole("button", { name: "Salvar" }));
    expect(screen.getByText("O desconto de vidro não pode ser negativo.")).toBeInTheDocument();
    expect(editar).not.toHaveBeenCalled();
  });
});
