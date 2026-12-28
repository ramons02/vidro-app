import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import DadosVidracaria from "@/components/vidracaria/DadosVidracaria";
import Mais from "@/components/Mais";
import * as sessao from "@/lib/auth/sessao";
import * as api from "@/lib/vidracaria/api";

function ok<T>(dados: T, mensagem = "ok"): api.Resultado<T> {
  return { ok: true, dados, mensagem };
}

const PREENCHIDO = {
  nome: "Vidraçaria Exemplo",
  cnpj: "11222333000181",
  logradouro: "Rua Exemplo",
  numero: "10",
  bairro: "Centro",
  cidade: "Belo Horizonte",
  uf: "MG",
  cep: "30110000",
  telefone: "3133334444",
  email: null,
  contatoPrivacidade: null,
};

beforeEach(() => {
  vi.restoreAllMocks();
  sessao.reiniciarParaTeste();
  vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(true);
});

describe("Dados da vidraçaria (HU-30)", () => {
  it("abre vazio quando ainda não preenchido e exige os campos obrigatórios", async () => {
    const u = userEvent.setup();
    vi.spyOn(api, "buscarVidracaria").mockResolvedValue(ok(null));
    const salvar = vi.spyOn(api, "salvarVidracaria");
    render(<DadosVidracaria />);
    await u.click(await screen.findByRole("button", { name: "Salvar" }));
    expect(screen.getAllByText("Campo obrigatório.").length).toBeGreaterThanOrEqual(5);
    expect(screen.getByText("Informe um CNPJ válido.")).toBeInTheDocument();
    expect(salvar).not.toHaveBeenCalled();
  });

  it("mostra o cadastro gravado, aceita alterar e salvar sem e-mail (CA-4, CA-5)", async () => {
    const u = userEvent.setup();
    vi.spyOn(api, "buscarVidracaria").mockResolvedValue(ok(PREENCHIDO));
    const salvar = vi.spyOn(api, "salvarVidracaria").mockResolvedValue(ok(PREENCHIDO, "Dados salvos."));
    render(<DadosVidracaria />);
    const nome = await screen.findByLabelText("Nome");
    expect(nome).toHaveValue("Vidraçaria Exemplo");
    expect(screen.getByLabelText("Telefone")).toHaveValue("(31) 3333-4444");
    await u.clear(nome);
    await u.type(nome, "Arte Exemplo");
    await u.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(salvar).toHaveBeenCalled());
    expect(salvar.mock.calls[0][0]).toMatchObject({ nome: "Arte Exemplo", cnpj: "11222333000181" });
    expect(await screen.findByText("Dados salvos.")).toBeInTheDocument();
  });

  it("mostra erro de campo devolvido pela API", async () => {
    const u = userEvent.setup();
    vi.spyOn(api, "buscarVidracaria").mockResolvedValue(ok(PREENCHIDO));
    vi.spyOn(api, "salvarVidracaria").mockResolvedValue({ ok: false, tipo: "validacao", mensagem: "x", erros: [{ campo: "cep", mensagem: "O CEP deve ter 8 números." }] });
    render(<DadosVidracaria />);
    await u.click(await screen.findByRole("button", { name: "Salvar" }));
    expect(await screen.findByText("O CEP deve ter 8 números.")).toBeInTheDocument();
  });

  it("sem conexão avisa e não carrega", async () => {
    vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    const buscar = vi.spyOn(api, "buscarVidracaria");
    render(<DadosVidracaria />);
    expect((await screen.findAllByText("Sem conexão. Conecte-se para ver ou alterar os dados da vidraçaria.")).length).toBeGreaterThan(0);
    expect(buscar).not.toHaveBeenCalled();
  });

  it("tem o campo opcional de contato de privacidade, salva aparado e limita o tamanho (HU-35)", async () => {
    const u = userEvent.setup();
    vi.spyOn(api, "buscarVidracaria").mockResolvedValue(ok(PREENCHIDO));
    const salvar = vi.spyOn(api, "salvarVidracaria").mockResolvedValue(ok(PREENCHIDO, "Dados salvos."));
    render(<DadosVidracaria />);
    const campo = await screen.findByLabelText("Contato de privacidade (opcional)");
    expect(campo).toHaveAttribute("maxLength", "120");
    expect(campo).toHaveAccessibleDescription(/LGPD/);
    await u.type(campo, "  privacidade@exemplo.com.br ");
    await u.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(salvar).toHaveBeenCalled());
    expect(salvar.mock.calls[0][0]).toMatchObject({ contatoPrivacidade: "  privacidade@exemplo.com.br " });
    expect(api.validarVidracaria({ ...api.paraFormulario(PREENCHIDO), contatoPrivacidade: "x".repeat(121) })).toMatchObject({
      contatoPrivacidade: "Texto acima do tamanho permitido.",
    });
    expect(api.validarVidracaria({ ...api.paraFormulario(PREENCHIDO), contatoPrivacidade: "" }).contatoPrivacidade).toBeUndefined();
  });

  it("o item aparece no menu Mais", () => {
    render(<Mais />);
    expect(screen.getByRole("link", { name: /Dados da vidraçaria/ })).toHaveAttribute("href", "/sistema/vidracaria");
  });
});
