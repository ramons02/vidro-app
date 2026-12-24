import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ClienteForm from "@/components/ClienteForm";
import * as sessao from "@/lib/auth/sessao";
import * as api from "@/lib/clientes/api";

const SALVO: api.Cliente = {
  id: 7,
  nome: "Maria",
  telefone: "31988221010",
  email: null,
  endereco: null,
  cidade: null,
  ativo: true,
  idLocal: null,
};

function ok<T>(dados: T, mensagem = "ok"): api.Resultado<T> {
  return { ok: true, dados, mensagem };
}

beforeEach(() => {
  vi.restoreAllMocks();
  sessao.reiniciarParaTeste();
  vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(true);
});

describe("ClienteForm", () => {
  it("só o nome é obrigatório", async () => {
    const u = userEvent.setup();
    const criar = vi.spyOn(api, "criarCliente").mockResolvedValue(ok(SALVO, "Cliente cadastrado."));
    const onSalvo = vi.fn();
    render(<ClienteForm onSalvo={onSalvo} onCancelar={() => {}} />);
    await u.click(screen.getByRole("button", { name: "Salvar" }));
    expect(screen.getByText("Informe o nome do cliente.")).toBeInTheDocument();
    expect(criar).not.toHaveBeenCalled();
    await u.type(screen.getByLabelText("Nome"), "  ");
    await u.click(screen.getByRole("button", { name: "Salvar" }));
    expect(screen.getByText("Informe o nome do cliente.")).toBeInTheDocument();
    await u.type(screen.getByLabelText("Nome"), "Maria");
    await u.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(onSalvo).toHaveBeenCalledWith(SALVO, "Cliente cadastrado."));
  });

  it("aplica a máscara no telefone e recusa fora de 10 ou 11 dígitos", async () => {
    const u = userEvent.setup();
    const criar = vi.spyOn(api, "criarCliente");
    render(<ClienteForm onSalvo={() => {}} onCancelar={() => {}} />);
    await u.type(screen.getByLabelText("Nome"), "Maria");
    await u.type(screen.getByLabelText("Telefone"), "319882210");
    expect(screen.getByLabelText("Telefone")).toHaveValue("(31) 9882-210");
    await u.click(screen.getByRole("button", { name: "Salvar" }));
    expect(screen.getByText("Informe um telefone com DDD, de 10 ou 11 números.")).toBeInTheDocument();
    expect(criar).not.toHaveBeenCalled();
  });

  it("recusa e-mail inválido e aceita e-mail vazio", async () => {
    const u = userEvent.setup();
    const criar = vi.spyOn(api, "criarCliente").mockResolvedValue(ok(SALVO));
    render(<ClienteForm onSalvo={() => {}} onCancelar={() => {}} />);
    await u.type(screen.getByLabelText("Nome"), "Maria");
    await u.type(screen.getByLabelText("E-mail"), "maria@");
    await u.click(screen.getByRole("button", { name: "Salvar" }));
    expect(screen.getByText("Informe um e-mail válido.")).toBeInTheDocument();
    expect(criar).not.toHaveBeenCalled();
    await u.clear(screen.getByLabelText("E-mail"));
    await u.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(criar).toHaveBeenCalledTimes(1));
  });

  it("duplo toque em Salvar envia uma única vez", async () => {
    const u = userEvent.setup();
    let liberar: (r: api.Resultado<api.Cliente>) => void = () => {};
    const criar = vi.spyOn(api, "criarCliente").mockReturnValue(new Promise((res) => (liberar = res)));
    render(<ClienteForm onSalvo={() => {}} onCancelar={() => {}} />);
    await u.type(screen.getByLabelText("Nome"), "Maria");
    const salvar = screen.getByRole("button", { name: "Salvar" });
    await u.dblClick(salvar);
    expect(criar).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Salvando…" })).toBeDisabled();
    liberar(ok(SALVO));
  });

  it("cliente novo sem conexão fica guardado no aparelho e vai para a fila, sem chamar a API (HU-22)", async () => {
    const u = userEvent.setup();
    vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    const criar = vi.spyOn(api, "criarCliente");
    const salvo = vi.fn();
    render(<ClienteForm onSalvo={salvo} onCancelar={() => {}} />);
    await u.type(screen.getByLabelText("Nome"), "Maria");
    await u.click(screen.getByRole("button", { name: "Salvar" }));
    expect(salvo).toHaveBeenCalledWith(expect.objectContaining({ nome: "Maria", pendente: true }), "Cliente salvo neste aparelho. Será enviado quando a conexão voltar.");
    expect(criar).not.toHaveBeenCalled();
  });

  it("edição offline avisa a mensagem de alteração e mostra erro de campo da API", async () => {
    const u = userEvent.setup();
    const editar = vi.spyOn(api, "editarCliente").mockResolvedValue({
      ok: false,
      tipo: "validacao",
      mensagem: "Informe um e-mail válido.",
      erros: [{ campo: "email", mensagem: "Informe um e-mail válido." }],
    });
    vi.spyOn(api, "buscarCliente").mockResolvedValue(ok({ ...SALVO, documentoMascarado: null, numero: null, bairro: null, uf: null, cep: null }));
    render(<ClienteForm cliente={SALVO} onSalvo={() => {}} onCancelar={() => {}} />);
    await waitFor(() => expect(screen.getByLabelText("Telefone")).toHaveValue("(31) 98822-1010"));
    await u.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(editar).toHaveBeenCalledWith(7, expect.objectContaining({ nome: "Maria" })));
    expect(await screen.findByText("Informe um e-mail válido.")).toBeInTheDocument();
    vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    await u.click(screen.getByRole("button", { name: "Salvar" }));
    expect(screen.getByText("Sem conexão. Conecte-se para alterar este cliente.")).toBeInTheDocument();
  });
});
