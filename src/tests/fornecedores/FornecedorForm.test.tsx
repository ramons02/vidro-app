import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import FornecedorForm from "@/components/fornecedores/FornecedorForm";
import * as api from "@/lib/fornecedores/api";
import { forn, ok, preparar } from "./apoio";

beforeEach(preparar);
const salvar = (u: ReturnType<typeof userEvent.setup>) => u.click(screen.getByRole("button", { name: "Salvar" }));

describe("FornecedorForm", () => {
  it("campos vazios: mensagens exatas e nada é enviado (CA-2)", async () => {
    const u = userEvent.setup();
    const criar = vi.spyOn(api, "criarFornecedor");
    render(<FornecedorForm onSalvo={() => {}} onCancelar={() => {}} />);
    await salvar(u);
    expect(screen.getByText("Informe o nome do fornecedor.")).toBeInTheDocument();
    expect(screen.getByText("Informe um telefone ou WhatsApp.")).toBeInTheDocument();
    expect(screen.getByText("Marque ao menos um item que o fornecedor fornece.")).toBeInTheDocument();
    expect(screen.getByText("Informe o prazo em dias, de 0 a 365.")).toBeInTheDocument();
    expect(criar).not.toHaveBeenCalled();
  });

  it("telefone incompleto e prazo fora da faixa", async () => {
    const u = userEvent.setup();
    render(<FornecedorForm onSalvo={() => {}} onCancelar={() => {}} />);
    await u.type(screen.getByLabelText("Telefone"), "31999");
    await u.type(screen.getByLabelText(/Prazo/), "366");
    await salvar(u);
    expect(screen.getByText("Informe o telefone com DDD.")).toBeInTheDocument();
    expect(screen.getByText("Informe o prazo em dias, de 0 a 365.")).toBeInTheDocument();
  });

  it("máscara de telefone e WhatsApp, enviados só com dígitos", async () => {
    const u = userEvent.setup();
    const criar = vi.spyOn(api, "criarFornecedor").mockResolvedValue(ok(forn(), "Fornecedor cadastrado."));
    const aoSalvar = vi.fn();
    render(<FornecedorForm onSalvo={aoSalvar} onCancelar={() => {}} />);
    await u.type(screen.getByLabelText("Nome"), "  Vidros Exemplo Têmpera ");
    await u.type(screen.getByLabelText("Telefone"), "3133334444");
    expect(screen.getByLabelText("Telefone")).toHaveValue("(31) 3333-4444");
    await u.type(screen.getByLabelText("WhatsApp"), "31900000000");
    expect(screen.getByLabelText("WhatsApp")).toHaveValue("(31) 90000-0000");
    await u.click(screen.getByLabelText("Vidro"));
    await u.type(screen.getByLabelText(/Descrição/), "Têmpera e lapidação");
    await u.type(screen.getByLabelText(/Prazo/), "5");
    await salvar(u);
    await waitFor(() =>
      expect(criar).toHaveBeenCalledWith({
        nome: "Vidros Exemplo Têmpera",
        telefone: "3133334444",
        whatsapp: "31900000000",
        categorias: ["VIDRO"],
        descricao: "Têmpera e lapidação",
        prazoMedioDias: 5,
      }),
    );
    expect(aoSalvar).toHaveBeenCalled();
  });

  it("só WhatsApp já basta como contato", async () => {
    const u = userEvent.setup();
    const criar = vi.spyOn(api, "criarFornecedor").mockResolvedValue(ok(forn()));
    render(<FornecedorForm onSalvo={() => {}} onCancelar={() => {}} />);
    await u.type(screen.getByLabelText("Nome"), "Novo");
    await u.type(screen.getByLabelText("WhatsApp"), "31900000000");
    await u.click(screen.getByLabelText("Ferragem"));
    await u.type(screen.getByLabelText(/Prazo/), "0");
    await salvar(u);
    await waitFor(() => expect(criar).toHaveBeenCalled());
    expect(criar.mock.calls[0][0]).toMatchObject({ telefone: "", whatsapp: "31900000000", prazoMedioDias: 0 });
  });

  it("botão desabilitado durante o envio: duplo toque grava uma vez", async () => {
    const u = userEvent.setup();
    let liberar: (v: api.Resultado<api.Fornecedor>) => void = () => {};
    const criar = vi.spyOn(api, "criarFornecedor").mockReturnValue(new Promise((r) => (liberar = r)));
    render(<FornecedorForm onSalvo={() => {}} onCancelar={() => {}} />);
    await u.type(screen.getByLabelText("Nome"), "Novo");
    await u.type(screen.getByLabelText("Telefone"), "3133334444");
    await u.click(screen.getByLabelText("Vidro"));
    await u.type(screen.getByLabelText(/Prazo/), "4");
    await salvar(u);
    expect(screen.getByRole("button", { name: "Salvando…" })).toBeDisabled();
    await u.click(screen.getByRole("button", { name: "Salvando…" }));
    expect(criar).toHaveBeenCalledTimes(1);
    liberar(ok(forn()));
  });

  it("nome repetido (422) aparece como aviso do formulário", async () => {
    const u = userEvent.setup();
    vi.spyOn(api, "criarFornecedor").mockResolvedValue({ ok: false, tipo: "recusada", mensagem: "Já existe um fornecedor com este nome.", erros: [] });
    render(<FornecedorForm onSalvo={() => {}} onCancelar={() => {}} />);
    await u.type(screen.getByLabelText("Nome"), "Novo");
    await u.type(screen.getByLabelText("Telefone"), "3133334444");
    await u.click(screen.getByLabelText("Vidro"));
    await u.type(screen.getByLabelText(/Prazo/), "4");
    await salvar(u);
    expect(await screen.findByText("Já existe um fornecedor com este nome.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Salvar" })).toBeEnabled();
  });

  it("edição traz os dados, com telefone formatado, e chama editar", async () => {
    const u = userEvent.setup();
    const editar = vi.spyOn(api, "editarFornecedor").mockResolvedValue(ok(forn()));
    render(<FornecedorForm fornecedor={forn()} onSalvo={() => {}} onCancelar={() => {}} />);
    expect(screen.getByLabelText("Telefone")).toHaveValue("(31) 3333-4444");
    expect(screen.getByLabelText("Vidro")).toBeChecked();
    expect(screen.getByLabelText(/Prazo/)).toHaveValue("5");
    await u.clear(screen.getByLabelText("Nome"));
    await u.type(screen.getByLabelText("Nome"), "Outro nome");
    await salvar(u);
    await waitFor(() => expect(editar).toHaveBeenCalled());
    expect(editar.mock.calls[0][0]).toBe(1);
    expect(editar.mock.calls[0][1].nome).toBe("Outro nome");
  });
});
