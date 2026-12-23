import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import MaterialForm from "@/components/MaterialForm";
import * as sessao from "@/lib/auth/sessao";
import * as api from "@/lib/materiais/api";

const MAT: api.Material = {
  id: 7,
  nome: "Roldana",
  categoria: "FERRAGEM",
  unidade: "UN",
  preco: "28.00",
  precoAtualizadoEm: null,
  ativo: true,
  emUso: false,
};

function ok<T>(dados: T, mensagem = "ok"): api.Resultado<T> {
  return { ok: true, dados, mensagem };
}

const salvar = (u: ReturnType<typeof userEvent.setup>) => u.click(screen.getByRole("button", { name: "Salvar" }));

beforeEach(() => {
  vi.restoreAllMocks();
  sessao.reiniciarParaTeste();
  vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(true);
});

describe("MaterialForm", () => {
  it("mostra as mensagens dos campos vazios e não chama a API", async () => {
    const u = userEvent.setup();
    const criar = vi.spyOn(api, "criarMaterial");
    render(<MaterialForm onSalvo={() => {}} onCancelar={() => {}} />);
    await salvar(u);
    expect(screen.getByText("Informe o nome do material.")).toBeInTheDocument();
    expect(screen.getByText("Escolha a categoria.")).toBeInTheDocument();
    expect(screen.getByText("Escolha a unidade.")).toBeInTheDocument();
    expect(screen.getByText("Informe o preço.")).toBeInTheDocument();
    expect(criar).not.toHaveBeenCalled();
  });

  it("o campo de preço abre o teclado numérico com vírgula", () => {
    render(<MaterialForm onSalvo={() => {}} onCancelar={() => {}} />);
    expect(screen.getByLabelText(/Preço/)).toHaveAttribute("inputmode", "decimal");
  });

  it("as unidades seguem a categoria: vidro só m², demais un, kit ou barra", async () => {
    const u = userEvent.setup();
    render(<MaterialForm onSalvo={() => {}} onCancelar={() => {}} />);
    await u.selectOptions(screen.getByLabelText("Categoria"), "VIDRO");
    expect(screen.getByLabelText("Unidade")).toHaveValue("M2");
    expect(screen.getAllByRole("option").map((o) => o.textContent)).not.toContain("un");
    await u.selectOptions(screen.getByLabelText("Categoria"), "FERRAGEM");
    expect(screen.getByLabelText("Unidade")).toHaveValue("");
    const rotulos = screen.getAllByRole("option").map((o) => o.textContent);
    expect(rotulos).toEqual(expect.arrayContaining(["un", "kit", "barra"]));
    expect(rotulos).not.toContain("m²");
  });

  it("recusa preço com ponto, com 3 casas e fora da faixa, com as mensagens da spec (CA-6)", async () => {
    const u = userEvent.setup();
    const criar = vi.spyOn(api, "criarMaterial");
    render(<MaterialForm onSalvo={() => {}} onCancelar={() => {}} />);
    await u.type(screen.getByLabelText("Nome"), "Roldana");
    await u.selectOptions(screen.getByLabelText("Categoria"), "FERRAGEM");
    await u.selectOptions(screen.getByLabelText("Unidade"), "UN");
    const preco = screen.getByLabelText(/Preço/);
    for (const e of ["12.5", "12,345"]) {
      await u.clear(preco);
      await u.type(preco, e);
      await salvar(u);
      expect(screen.getByText("Informe o preço com vírgula e até 2 casas decimais.")).toBeInTheDocument();
    }
    for (const e of ["0", "1.000.000,00"]) {
      await u.clear(preco);
      await u.type(preco, e);
      await salvar(u);
      expect(screen.getByText("O preço deve ser de R$ 0,01 até R$ 999.999,99.")).toBeInTheDocument();
    }
    expect(criar).not.toHaveBeenCalled();
  });

  it("envia o preço com vírgula e milhar como texto decimal exato", async () => {
    const u = userEvent.setup();
    const criar = vi.spyOn(api, "criarMaterial").mockResolvedValue(ok(MAT, "Material cadastrado."));
    const onSalvo = vi.fn();
    render(<MaterialForm onSalvo={onSalvo} onCancelar={() => {}} />);
    await u.type(screen.getByLabelText("Nome"), "Perfil");
    await u.selectOptions(screen.getByLabelText("Categoria"), "PERFIL");
    await u.selectOptions(screen.getByLabelText("Unidade"), "BARRA");
    await u.type(screen.getByLabelText(/Preço/), "1.234,5");
    await salvar(u);
    await waitFor(() => expect(criar).toHaveBeenCalledWith({ nome: "Perfil", categoria: "PERFIL", unidade: "BARRA", preco: "1234.50" }));
    expect(onSalvo).toHaveBeenCalled();
  });

  it("duplo toque em Salvar envia uma única vez", async () => {
    const u = userEvent.setup();
    let liberar: (r: api.Resultado<api.Material>) => void = () => {};
    const criar = vi.spyOn(api, "criarMaterial").mockReturnValue(new Promise((res) => (liberar = res)));
    render(<MaterialForm onSalvo={() => {}} onCancelar={() => {}} />);
    await u.type(screen.getByLabelText("Nome"), "Vidro");
    await u.selectOptions(screen.getByLabelText("Categoria"), "VIDRO");
    await u.type(screen.getByLabelText(/Preço/), "380");
    await u.dblClick(screen.getByRole("button", { name: "Salvar" }));
    expect(criar).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Salvando…" })).toBeDisabled();
    liberar(ok(MAT));
  });

  it("edição de preço mostra o valor com vírgula e envia o novo (CA-3)", async () => {
    const u = userEvent.setup();
    const editar = vi.spyOn(api, "editarMaterial").mockResolvedValue(ok({ ...MAT, preco: "31.50" }, "Material atualizado."));
    render(<MaterialForm material={MAT} onSalvo={() => {}} onCancelar={() => {}} />);
    const preco = screen.getByLabelText(/Preço/);
    expect(preco).toHaveValue("28,00");
    await u.clear(preco);
    await u.type(preco, "31,5");
    await salvar(u);
    await waitFor(() => expect(editar).toHaveBeenCalledWith(7, { nome: "Roldana", categoria: "FERRAGEM", unidade: "UN", preco: "31.50" }));
  });

  it("material em uso trava categoria e unidade e explica", () => {
    render(<MaterialForm material={{ ...MAT, emUso: true }} onSalvo={() => {}} onCancelar={() => {}} />);
    expect(screen.getByLabelText("Categoria")).toBeDisabled();
    expect(screen.getByLabelText("Unidade")).toBeDisabled();
    expect(screen.getByLabelText("Nome")).toBeEnabled();
    expect(screen.getByText("Material em uso: só o nome e o preço podem ser alterados.")).toBeInTheDocument();
  });

  it("nome repetido da API aparece como mensagem geral ou do campo", async () => {
    const u = userEvent.setup();
    vi.spyOn(api, "editarMaterial").mockResolvedValue({
      ok: false,
      tipo: "recusada",
      mensagem: "Já existe um material com esse nome, talvez inativo.",
      erros: [],
    });
    render(<MaterialForm material={MAT} onSalvo={() => {}} onCancelar={() => {}} />);
    await salvar(u);
    expect(await screen.findByText("Já existe um material com esse nome, talvez inativo.")).toBeInTheDocument();
  });

  it("sem conexão avisa e mantém o que foi digitado", async () => {
    const u = userEvent.setup();
    vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    const editar = vi.spyOn(api, "editarMaterial");
    render(<MaterialForm material={MAT} onSalvo={() => {}} onCancelar={() => {}} />);
    await u.clear(screen.getByLabelText("Nome"));
    await u.type(screen.getByLabelText("Nome"), "Outro nome");
    await salvar(u);
    expect(screen.getByText("Sem conexão. Conecte-se para alterar materiais.")).toBeInTheDocument();
    expect(screen.getByLabelText("Nome")).toHaveValue("Outro nome");
    expect(editar).not.toHaveBeenCalled();
  });
});
