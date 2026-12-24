import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ClienteDetalhe from "@/components/ClienteDetalhe";
import ClienteForm from "@/components/ClienteForm";
import * as sessao from "@/lib/auth/sessao";
import * as api from "@/lib/clientes/api";
import { gravarCopiaClientes, lerCopiaClientes } from "@/lib/offline/clientes";

const SALVO: api.Cliente = {
  id: 7,
  nome: "Maria",
  telefone: "31988221010",
  email: null,
  endereco: null,
  cidade: null,
  ativo: true,
  idLocal: null,
  tipoDocumento: null,
};

const COMPLETO: api.ClienteCompleto = {
  ...SALVO,
  endereco: "Rua Exemplo",
  cidade: "Belo Horizonte",
  tipoDocumento: "CNPJ",
  documentoMascarado: "**.***.***/01DE-35",
  numero: "100",
  bairro: "Centro",
  uf: "MG",
  cep: "30110000",
};

function ok<T>(dados: T, mensagem = "ok"): api.Resultado<T> {
  return { ok: true, dados, mensagem };
}

beforeEach(() => {
  vi.restoreAllMocks();
  sessao.reiniciarParaTeste();
  vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(true);
});

describe("ClienteForm com dados fiscais (HU-30)", () => {
  it("recusa documento inválido no campo e não envia (CA-2)", async () => {
    const u = userEvent.setup();
    const criar = vi.spyOn(api, "criarCliente");
    render(<ClienteForm onSalvo={() => {}} onCancelar={() => {}} />);
    await u.type(screen.getByLabelText("Nome"), "Maria");
    await u.type(screen.getByLabelText("CPF ou CNPJ"), "11111111111");
    await u.click(screen.getByRole("button", { name: "Salvar" }));
    expect(screen.getByText("CPF ou CNPJ inválido.")).toBeInTheDocument();
    expect(criar).not.toHaveBeenCalled();
  });

  it("recusa CEP incompleto e envia o CNPJ alfanumérico em maiúsculas, sem pontuação (CA-1)", async () => {
    const u = userEvent.setup();
    const criar = vi.spyOn(api, "criarCliente").mockResolvedValue(ok(SALVO));
    render(<ClienteForm onSalvo={() => {}} onCancelar={() => {}} />);
    await u.type(screen.getByLabelText("Nome"), "Maria");
    await u.type(screen.getByLabelText("CEP"), "3011");
    await u.click(screen.getByRole("button", { name: "Salvar" }));
    expect(screen.getByText("O CEP deve ter 8 números.")).toBeInTheDocument();
    await u.type(screen.getByLabelText("CEP"), "0000");
    await u.type(screen.getByLabelText("CPF ou CNPJ"), "12.abc.345/01de-35");
    await u.type(screen.getByLabelText("Logradouro"), "Rua Exemplo");
    await u.type(screen.getByLabelText("Número"), "100");
    await u.type(screen.getByLabelText("Bairro"), "Centro");
    await u.type(screen.getByLabelText("Cidade"), "Belo Horizonte");
    await u.selectOptions(screen.getByLabelText("UF"), "MG");
    await u.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(criar).toHaveBeenCalled());
    expect(criar.mock.calls[0][0]).toMatchObject({
      documento: "12ABC34501DE35",
      cep: "30110000",
      endereco: "Rua Exemplo",
      numero: "100",
      bairro: "Centro",
      cidade: "Belo Horizonte",
      uf: "MG",
    });
  });

  it("cliente sem os campos novos continua salvando (CA-3)", async () => {
    const u = userEvent.setup();
    const criar = vi.spyOn(api, "criarCliente").mockResolvedValue(ok(SALVO));
    render(<ClienteForm onSalvo={() => {}} onCancelar={() => {}} />);
    await u.type(screen.getByLabelText("Nome"), "Maria");
    await u.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(criar).toHaveBeenCalled());
  });

  it("na edição, carrega o detalhe antes de liberar o salvamento e mostra erro de campo da API", async () => {
    const u = userEvent.setup();
    const buscar = vi.spyOn(api, "buscarCliente").mockResolvedValue(ok(COMPLETO));
    vi.spyOn(api, "documentoDoCliente").mockResolvedValue(ok({ documento: "12ABC34501DE35" }));
    const editar = vi.spyOn(api, "editarCliente").mockResolvedValue({
      ok: false,
      tipo: "validacao",
      mensagem: "x",
      erros: [{ campo: "documento", mensagem: "CPF ou CNPJ inválido." }],
    });
    render(<ClienteForm cliente={SALVO} onSalvo={() => {}} onCancelar={() => {}} />);
    expect(screen.getByRole("button", { name: "Salvar" })).toBeDisabled();
    await waitFor(() => expect(screen.getByLabelText("CPF ou CNPJ")).toHaveValue("12ABC34501DE35"));
    expect(buscar).toHaveBeenCalledWith(7);
    expect(screen.getByLabelText("UF")).toHaveValue("MG");
    await u.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(editar).toHaveBeenCalled());
    expect(editar.mock.calls[0][1]).toMatchObject({ documento: "12ABC34501DE35", numero: "100", cep: "30110000" });
    expect(await screen.findByText("CPF ou CNPJ inválido.")).toBeInTheDocument();
  });

  it("se o detalhe não carregar, não deixa salvar para não apagar o que está gravado", async () => {
    vi.spyOn(api, "buscarCliente").mockResolvedValue({ ok: false, tipo: "erro", mensagem: "Não foi possível carregar os dados do cliente. Tente novamente.", erros: [] });
    render(<ClienteForm cliente={SALVO} onSalvo={() => {}} onCancelar={() => {}} />);
    expect(await screen.findByText("Não foi possível carregar os dados do cliente. Tente novamente.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Salvar" })).toBeDisabled();
  });
});

describe("ClienteDetalhe com dados fiscais (HU-30)", () => {
  it("mostra o documento mascarado e o endereço completo", async () => {
    vi.spyOn(api, "historicoCliente").mockResolvedValue(ok([]));
    vi.spyOn(api, "buscarCliente").mockResolvedValue(ok(COMPLETO));
    render(
      <ClienteDetalhe
        cliente={{ ...SALVO, tipoDocumento: "CNPJ" }}
        onEditar={() => {}}
        onFechar={() => {}}
        onMudou={() => {}}
        onRemovido={() => {}}
      />,
    );
    expect(await screen.findByText(/CNPJ \*\*\.\*\*\*\.\*\*\*\/01DE-35/)).toBeInTheDocument();
    expect(screen.queryByText(/12ABC34501DE35/)).not.toBeInTheDocument();
    expect(screen.getByText("30110-000")).toBeInTheDocument();
    expect(screen.getByText("Centro")).toBeInTheDocument();
  });
});

describe("cópia local de clientes (HU-30, FR-004)", () => {
  it("não guarda documento, número, bairro, UF nem CEP, só o tipo", () => {
    gravarCopiaClientes([COMPLETO]);
    const guardado = JSON.stringify(lerCopiaClientes());
    expect(guardado).not.toContain("12ABC34501DE35");
    expect(guardado).not.toContain("30110000");
    expect(guardado).not.toContain("Centro");
    expect(guardado).toContain("CNPJ");
  });
});
