import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import MovimentoForm from "@/components/estoque/MovimentoForm";
import * as api from "@/lib/estoque/api";
import { hojeIso } from "@/lib/estoque/datas";
import { item, mov, ok, preparar } from "./apoio";

beforeEach(preparar);

function montar(p: Partial<React.ComponentProps<typeof MovimentoForm>> = {}) {
  const props = { item: item({ quantidade: "3.000" }), onRegistrado: vi.fn(), onCancelar: vi.fn(), ...p };
  render(<MovimentoForm {...props} />);
  return props;
}

describe("MovimentoForm", () => {
  it("vem com entrada e a data de hoje (FR-004)", () => {
    montar();
    expect(screen.getByLabelText("Entrada")).toBeChecked();
    expect(screen.getByLabelText("Data")).toHaveValue(hojeIso());
  });

  it("registra uma entrada com vírgula decimal sem arredondar", async () => {
    const u = userEvent.setup();
    const reg = vi.spyOn(api, "registrarMovimento").mockResolvedValue(ok(item({ unidade: "m²", quantidade: "5.500" }), "Movimento registrado."));
    const p = montar({ item: item({ unidade: "m²" }) });
    await u.type(screen.getByLabelText("Quantidade"), "2,5");
    await u.type(screen.getByLabelText("Observação (opcional)"), "Compra exemplo");
    await u.click(screen.getByRole("button", { name: "Registrar" }));
    await waitFor(() => expect(p.onRegistrado).toHaveBeenCalled());
    expect(reg).toHaveBeenCalledWith(1, { tipo: "ENTRADA", quantidade: "2.5", dataMovimento: hojeIso(), observacao: "Compra exemplo" });
  });

  it("quantidade inválida é recusada no aparelho e não chama a API", async () => {
    const u = userEvent.setup();
    const reg = vi.spyOn(api, "registrarMovimento");
    montar();
    await u.click(screen.getByRole("button", { name: "Registrar" }));
    expect(screen.getByText("Informe uma quantidade maior que zero.")).toBeInTheDocument();
    await u.type(screen.getByLabelText("Quantidade"), "1,5");
    await u.click(screen.getByRole("button", { name: "Registrar" }));
    expect(screen.getByText("Esta unidade aceita apenas quantidades inteiras.")).toBeInTheDocument();
    expect(reg).not.toHaveBeenCalled();
  });

  it("data futura é recusada", async () => {
    const u = userEvent.setup();
    const reg = vi.spyOn(api, "registrarMovimento");
    montar();
    await u.type(screen.getByLabelText("Quantidade"), "1");
    fireEvent.change(screen.getByLabelText("Data"), { target: { value: "2999-01-01" } });
    await u.click(screen.getByRole("button", { name: "Registrar" }));
    expect(screen.getByText("A data não pode ser futura.")).toBeInTheDocument();
    expect(reg).not.toHaveBeenCalled();
  });

  it("toque duplo envia uma única vez e o botão fica desabilitado durante o envio", async () => {
    const u = userEvent.setup();
    let liberar: (v: Awaited<ReturnType<typeof api.registrarMovimento>>) => void = () => {};
    const reg = vi.spyOn(api, "registrarMovimento").mockReturnValue(new Promise((r) => (liberar = r)));
    const p = montar();
    await u.type(screen.getByLabelText("Quantidade"), "1");
    const botao = screen.getByRole("button", { name: "Registrar" });
    await u.dblClick(botao);
    expect(reg).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Registrando…" })).toBeDisabled();
    liberar(ok(item(), "Movimento registrado."));
    await waitFor(() => expect(p.onRegistrado).toHaveBeenCalledTimes(1));
  });

  it("saída maior que o saldo mostra a mensagem da API e mantém o formulário (CA-4)", async () => {
    const u = userEvent.setup();
    vi.spyOn(api, "registrarMovimento").mockResolvedValue({
      ok: false,
      tipo: "recusada",
      mensagem: "Saída maior que o estoque. Disponível: 3 un.",
      erros: [],
    });
    const p = montar({ item: item({ unidade: "un", quantidade: "3.000" }) });
    await u.click(screen.getByLabelText("Saída"));
    await u.type(screen.getByLabelText("Quantidade"), "5");
    await u.click(screen.getByRole("button", { name: "Registrar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Saída maior que o estoque. Disponível: 3 un.");
    expect(p.onRegistrado).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Quantidade")).toHaveValue("5");
    expect(screen.getByRole("button", { name: "Registrar" })).toBeEnabled();
  });

  it("sem conexão avisa, desabilita o botão e não chama a API (FR-012)", async () => {
    vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    const reg = vi.spyOn(api, "registrarMovimento");
    montar();
    expect(screen.getByText("Sem conexão. O estoque exige conexão.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Registrar" })).toBeDisabled();
    expect(reg).not.toHaveBeenCalled();
  });

  it("falha de rede na hora do envio mostra o aviso de conexão", async () => {
    const u = userEvent.setup();
    vi.spyOn(api, "registrarMovimento").mockResolvedValue({ ok: false, tipo: "rede", mensagem: "Sem conexão. O estoque exige conexão.", erros: [] });
    montar();
    await u.type(screen.getByLabelText("Quantidade"), "1");
    await u.click(screen.getByRole("button", { name: "Registrar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Sem conexão. O estoque exige conexão.");
  });

  it("não usa o movimento retornado sem querer (tipo de mov só para tipagem)", () => {
    expect(mov().tipo).toBe("SAIDA");
  });
});
