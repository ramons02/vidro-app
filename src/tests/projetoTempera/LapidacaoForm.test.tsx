import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LapidacaoForm from "@/components/relatorio/LapidacaoForm";
import * as sessao from "@/lib/auth/sessao";
import { validarItem } from "@/lib/projetoTempera/formulario";
import { servidorFalso } from "../orcamento/apoio";
import { peca } from "./apoio";

beforeEach(() => vi.spyOn(sessao, "obterToken").mockReturnValue("jwt"));
afterEach(() => vi.restoreAllMocks());

const rotaSalvar = (status = 200, mensagem = "Dados do vidro salvos.") => ({
  metodo: "PUT",
  caminho: /projeto-tempera\/41\/itens\/901$/,
  responder: (corpo: unknown) => ({
    status,
    corpo: { mensagem, dados: status === 200 ? peca({ lapidacao: "POLIDA", furosQuantidade: 2, furoDiametroMm: "12.0", ...(corpo as object) }) : null },
  }),
});

function montar(p = peca()) {
  const props = { orcamentoId: 41, peca: p, onSalvo: vi.fn(), onCancelar: vi.fn() };
  render(<LapidacaoForm {...props} />);
  return props;
}

describe("validarItem (FR-006)", () => {
  const base = { lapidacao: "RETA" as const, furos: "0", diametro: "", observacao: "" };
  it("sem furos não pede diâmetro e envia nulo", () => {
    expect(validarItem(base).dados).toEqual({ lapidacao: "RETA", furosQuantidade: 0, furoDiametroMm: null, observacao: null });
  });
  it("com furos o diâmetro é obrigatório", () => {
    expect(validarItem({ ...base, furos: "2" }).erros.diametro).toBe("Informe o diâmetro dos furos.");
  });
  it("diâmetro lido com vírgula vira texto com ponto", () => {
    expect(validarItem({ ...base, furos: "2", diametro: "12,5" }).dados?.furoDiametroMm).toBe("12.5");
  });
  it("diâmetro zero ou com casas demais é inválido", () => {
    expect(validarItem({ ...base, furos: "1", diametro: "0" }).erros.diametro).toBe("Diâmetro dos furos inválido.");
    expect(validarItem({ ...base, furos: "1", diametro: "1,25" }).erros.diametro).toBe("Diâmetro dos furos inválido.");
  });
  it("furos fora de 0 a 50 e observação longa são recusados", () => {
    expect(validarItem({ ...base, furos: "51" }).erros.furos).toBe("Quantidade de furos inválida.");
    expect(validarItem({ ...base, furos: "" }).erros.furos).toBe("Quantidade de furos inválida.");
    expect(validarItem({ ...base, observacao: "x".repeat(201) }).erros.observacao).toBe("A observação deve ter no máximo 200 caracteres.");
  });
});

describe("Formulário de lapidação e furos (CA-2)", () => {
  it("começa em Reta e Sem furos para item novo", () => {
    montar();
    expect(screen.getByLabelText("Lapidação")).toHaveValue("RETA");
    expect(screen.getByLabelText("Furos")).toHaveValue("0");
    expect(screen.getByLabelText("Diâmetro dos furos (mm)")).toBeDisabled();
  });

  it("furos sem diâmetro mostra o erro e não chama a API", async () => {
    const { spy } = servidorFalso({ rotas: [rotaSalvar()] });
    montar();
    const u = userEvent.setup();
    await u.clear(screen.getByLabelText("Furos"));
    await u.type(screen.getByLabelText("Furos"), "2");
    await u.click(screen.getByRole("button", { name: "Salvar" }));
    expect(screen.getByText("Informe o diâmetro dos furos.")).toBeInTheDocument();
    expect(spy.mock.calls.filter(([u2]) => String(u2).includes("itens"))).toHaveLength(0);
  });

  it("salva Polida com 2 furos de 12 mm e devolve a peça atualizada", async () => {
    const { pedidos } = servidorFalso({ rotas: [rotaSalvar()] });
    const props = montar();
    const u = userEvent.setup();
    await u.selectOptions(screen.getByLabelText("Lapidação"), "POLIDA");
    await u.clear(screen.getByLabelText("Furos"));
    await u.type(screen.getByLabelText("Furos"), "2");
    await u.type(screen.getByLabelText("Diâmetro dos furos (mm)"), "12");
    await u.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(props.onSalvo).toHaveBeenCalled());
    expect(pedidos.find((p) => p.metodo === "PUT")?.corpo).toEqual({ lapidacao: "POLIDA", furosQuantidade: 2, furoDiametroMm: "12.0", observacao: null });
  });

  it("recusa da API aparece e o que foi digitado permanece", async () => {
    servidorFalso({ rotas: [rotaSalvar(422, "Este item não faz parte do projeto para têmpera.")] });
    montar();
    const u = userEvent.setup();
    await u.type(screen.getByLabelText("Observação"), "Furos a 10 cm da borda");
    await u.click(screen.getByRole("button", { name: "Salvar" }));
    expect(await screen.findByText("Este item não faz parte do projeto para têmpera.")).toBeInTheDocument();
    expect(screen.getByLabelText("Observação")).toHaveValue("Furos a 10 cm da borda");
  });

  it("sem conexão avisa, não chama a API e mantém os dados (FR-011)", async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const { spy } = servidorFalso({ rotas: [rotaSalvar()] });
    montar();
    const u = userEvent.setup();
    await u.type(screen.getByLabelText("Observação"), "teste");
    await u.click(screen.getByRole("button", { name: "Salvar" }));
    expect(screen.getByText("Sem conexão. Conecte-se para salvar.")).toBeInTheDocument();
    expect(screen.getByLabelText("Observação")).toHaveValue("teste");
    expect(spy).not.toHaveBeenCalled();
  });

  it("Cancelar fecha sem salvar", async () => {
    const props = montar();
    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(props.onCancelar).toHaveBeenCalled();
  });
});
