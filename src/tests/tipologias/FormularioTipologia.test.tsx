import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as sessao from "@/lib/auth/sessao";
import { abrirForm, campo, respostaCriada } from "./apoioForm";

beforeEach(() => {
  vi.spyOn(sessao, "obterToken").mockReturnValue("jwt");
});
afterEach(() => vi.restoreAllMocks());

describe("FormularioTipologia", () => {
  it("abre com os valores padrão: Alumínio, 2 folhas, Janela, primeira linha em ordem alfabética, meia esquadria marcada", () => {
    abrirForm();
    expect(campo("Categoria")).toHaveValue("ALUMINIO");
    expect(campo("Nº de folhas")).toHaveValue("2");
    expect(campo("Modelo do desenho")).toHaveValue("JANELA");
    expect(campo("Linha do perfil")).toHaveValue("1");
    expect(screen.getByRole("option", { name: "Gold 30" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Antiga 20" })).toBeNull();
    expect(campo("Trespasse entre folhas (cm)")).toHaveValue("2,5");
    expect(campo("Desconto na altura da folha (cm)")).toHaveValue("3,5");
    expect(screen.getByLabelText("Marco com meia esquadria (corte 45°)")).toBeChecked();
    expect(screen.getByRole("option", { name: "Vidro temperado" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Vidro fixo" })).toBeInTheDocument();
  });

  it("limita as folhas de 1 a 8", async () => {
    abrirForm();
    const folhas = campo("Nº de folhas");
    await userEvent.clear(folhas);
    await userEvent.type(folhas, "9");
    expect(folhas).toHaveValue("8");
    await userEvent.clear(folhas);
    await userEvent.type(folhas, "0");
    await userEvent.tab();
    expect(folhas).toHaveValue("1");
    await userEvent.clear(folhas);
    await userEvent.tab();
    expect(folhas).toHaveValue("1");
  });

  it('sem nome mostra "Informe o nome da tipologia." e não envia', async () => {
    abrirForm();
    const f = vi.spyOn(globalThis, "fetch");
    await userEvent.click(screen.getByRole("button", { name: "Salvar tipologia" }));
    expect(screen.getByText("Informe o nome da tipologia.")).toBeInTheDocument();
    await userEvent.type(campo("Nome"), "    ");
    await userEvent.click(screen.getByRole("button", { name: "Salvar tipologia" }));
    expect(screen.getByText("Informe o nome da tipologia.")).toBeInTheDocument();
    expect(f).not.toHaveBeenCalled();
  });

  it("recusa nome com mais de 80 caracteres", async () => {
    abrirForm();
    await userEvent.type(campo("Nome"), "a".repeat(81));
    await userEvent.click(screen.getByRole("button", { name: "Salvar tipologia" }));
    expect(screen.getByText("O nome deve ter no máximo 80 caracteres.")).toBeInTheDocument();
  });

  it("envia a tipologia de alumínio com decimais em texto e Salvar fica desabilitado durante o envio", async () => {
    let liberar: (r: Response) => void = () => {};
    const f = vi.spyOn(globalThis, "fetch").mockImplementation(() => new Promise((r) => (liberar = r)));
    const { onSalvo } = abrirForm();
    await userEvent.type(campo("Nome"), "  Janela veneziana 3 folhas ");
    await userEvent.clear(campo("Desconto na altura da folha (cm)"));
    await userEvent.type(campo("Desconto na altura da folha (cm)"), "4,5");
    const botao = screen.getByRole("button", { name: "Salvar tipologia" });
    await userEvent.dblClick(botao);
    expect(f).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Salvando…" })).toBeDisabled();
    expect(JSON.parse(String(f.mock.calls[0][1]?.body))).toEqual({
      nome: "Janela veneziana 3 folhas",
      categoria: "ALUMINIO",
      folhas: 2,
      modelo: "JANELA",
      linhaAluminioId: 1,
      trespasseCm: "2.5",
      descontoAlturaCm: "4.5",
      meiaEsquadria: true,
    });
    liberar(respostaCriada({ nome: "Janela veneziana 3 folhas" }));
    await waitFor(() => expect(onSalvo).toHaveBeenCalledTimes(1));
    expect(onSalvo.mock.calls[0][1]).toBe("Tipologia cadastrada.");
  });

  it("vidro não envia campos de alumínio", async () => {
    const f = vi.spyOn(globalThis, "fetch").mockResolvedValue(respostaCriada({ categoria: "VIDRO_TEMPERADO" }));
    abrirForm();
    await userEvent.selectOptions(campo("Categoria"), "VIDRO_TEMPERADO");
    await userEvent.selectOptions(campo("Modelo do desenho"), "BOX");
    await userEvent.type(campo("Nome"), "Box meu");
    await userEvent.click(screen.getByRole("button", { name: "Salvar tipologia" }));
    await waitFor(() => expect(f).toHaveBeenCalled());
    expect(JSON.parse(String(f.mock.calls[0][1]?.body))).toEqual({ nome: "Box meu", categoria: "VIDRO_TEMPERADO", folhas: 2, modelo: "BOX" });
  });

  it("mostra o erro da API no campo e mantém o formulário aberto", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({ sucesso: false, mensagem: "Já existe uma tipologia com esse nome.", erros: [{ campo: "nome", mensagem: "Já existe uma tipologia com esse nome." }] }),
        { status: 422 },
      ),
    );
    const { onSalvo } = abrirForm();
    await userEvent.type(campo("Nome"), "Janela 2 folhas");
    await userEvent.click(screen.getByRole("button", { name: "Salvar tipologia" }));
    expect(await screen.findByText("Já existe uma tipologia com esse nome.")).toBeInTheDocument();
    expect(onSalvo).not.toHaveBeenCalled();
    expect(campo("Nome")).toHaveValue("Janela 2 folhas");
  });

  it("linha inativada por outra pessoa: mostra a mensagem da API", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ sucesso: false, mensagem: "Escolha uma linha de alumínio ativa.", erros: [{ campo: "linhaAluminioId", mensagem: "Escolha uma linha de alumínio ativa." }] }), { status: 422 }),
    );
    abrirForm();
    await userEvent.type(campo("Nome"), "Nova");
    await userEvent.click(screen.getByRole("button", { name: "Salvar tipologia" }));
    expect(await screen.findByText("Escolha uma linha de alumínio ativa.")).toBeInTheDocument();
  });
});
