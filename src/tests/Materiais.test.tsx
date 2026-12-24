import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Materiais from "@/components/Materiais";
import * as sessao from "@/lib/auth/sessao";
import * as api from "@/lib/materiais/api";

function mat(p: Partial<api.Material>): api.Material {
  return {
    id: 1,
    nome: "Vidro temperado incolor 8mm",
    categoria: "VIDRO",
    unidade: "M2",
    preco: "380.00",
    precoAtualizadoEm: null,
    ativo: true,
    emUso: false,
    ...p,
  };
}

const LISTA = [
  mat({ id: 1 }),
  mat({ id: 2, nome: "Roldana para box", categoria: "FERRAGEM", unidade: "UN", preco: "28.00" }),
  mat({ id: 3, nome: "Perfil Ú 6m", categoria: "PERFIL", unidade: "BARRA", preco: "1234.56", emUso: true }),
  mat({ id: 4, nome: "Kit antigo", categoria: "ACESSORIO", unidade: "KIT", preco: "9.90", ativo: false }),
];

function ok<T>(dados: T, mensagem = "ok"): api.Resultado<T> {
  return { ok: true, dados, mensagem };
}

function linhaDe(nome: string) {
  return screen.getByText(nome).closest("li") as HTMLElement;
}

beforeEach(() => {
  vi.restoreAllMocks();
  sessao.reiniciarParaTeste();
  vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(true);
  vi.spyOn(api, "listarMateriais").mockResolvedValue(ok(LISTA));
});

describe("Materiais: lista e busca", () => {
  it("lista os ativos em ordem alfabética com nome, unidade e preço em R$ (CA-1)", async () => {
    render(<Materiais />);
    await screen.findByText("Roldana para box");
    const nomes = screen.getAllByRole("listitem").map((li) => li.querySelector(".t")?.textContent);
    expect(nomes).toEqual(["Perfil Ú 6m", "Roldana para box", "Vidro temperado incolor 8mm"]);
    const l = linhaDe("Roldana para box");
    expect(within(l).getByText("R$ 28,00")).toBeInTheDocument();
    expect(within(l).getByText(/Unidade: un/)).toBeInTheDocument();
    expect(within(linhaDe("Perfil Ú 6m")).getByText("R$ 1.234,56")).toBeInTheDocument();
    expect(within(linhaDe("Vidro temperado incolor 8mm")).getByText(/Unidade: m²/)).toBeInTheDocument();
    expect(screen.queryByText("Kit antigo")).not.toBeInTheDocument();
  });

  it("busca por parte do nome sem acento nem caixa", async () => {
    const u = userEvent.setup();
    render(<Materiais />);
    await screen.findByText("Roldana para box");
    await u.type(screen.getByRole("searchbox"), "  PERFIL u ");
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    await u.clear(screen.getByRole("searchbox"));
    await u.type(screen.getByRole("searchbox"), "zzz");
    expect(screen.getByText("Nenhum material encontrado.")).toBeInTheDocument();
  });

  it("filtra por categoria e mostra inativos quando ligado", async () => {
    const u = userEvent.setup();
    render(<Materiais />);
    await screen.findByText("Roldana para box");
    await u.selectOptions(screen.getByLabelText("Filtrar por categoria"), "FERRAGEM");
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    await u.selectOptions(screen.getByLabelText("Filtrar por categoria"), "");
    await u.click(screen.getByRole("checkbox", { name: "Mostrar inativos" }));
    expect(within(linhaDe("Kit antigo")).getByText("Inativo")).toBeInTheDocument();
  });

  it("sem conexão avisa e não chama a API", async () => {
    vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    render(<Materiais />);
    expect(await screen.findByText("Sem conexão. Conecte-se para ver os materiais.")).toBeInTheDocument();
    expect(api.listarMateriais).not.toHaveBeenCalled();
  });
});

describe("Materiais: remover, inativar e reativar", () => {
  async function abrir(nome: string) {
    const u = userEvent.setup();
    render(<Materiais />);
    await screen.findByText("Roldana para box");
    await u.click(screen.getByRole("button", { name: `Abrir ${nome}` }));
    return u;
  }

  it("remover em uso é recusado e oferece Inativar (CA-5)", async () => {
    vi.spyOn(api, "removerMaterial").mockResolvedValue({
      ok: false,
      tipo: "conflito",
      mensagem: api.MSG_MATERIAIS.emUsoRemocao,
      erros: [],
      dados: { podeInativar: true },
    });
    const inativar = vi.spyOn(api, "inativarMaterial").mockResolvedValue(ok(mat({ id: 3, ativo: false }), "Material inativado."));
    const u = await abrir("Perfil Ú 6m");
    await u.click(screen.getByRole("button", { name: "Remover" }));
    await u.click(screen.getByRole("button", { name: "Remover" }));
    expect(await screen.findByText(/está em uso e não pode ser removido/)).toBeInTheDocument();
    await u.click(within(screen.getByRole("alert")).getByRole("button", { name: "Inativar" }));
    await waitFor(() => expect(inativar).toHaveBeenCalledWith(3));
  });

  it("remover sem uso pede confirmação e remove da lista", async () => {
    const remover = vi.spyOn(api, "removerMaterial").mockResolvedValue(ok(null, "Material removido."));
    const u = await abrir("Roldana para box");
    await u.click(screen.getByRole("button", { name: "Remover" }));
    expect(remover).not.toHaveBeenCalled();
    await u.click(screen.getByRole("button", { name: "Remover" }));
    await waitFor(() => expect(remover).toHaveBeenCalledWith(2));
    await waitFor(() => expect(api.listarMateriais).toHaveBeenCalledTimes(2));
    expect(screen.getByRole("button", { name: "+ Novo material" })).toBeInTheDocument();
  });

  it("inativo oferece Reativar", async () => {
    const reativar = vi.spyOn(api, "reativarMaterial").mockResolvedValue(ok(mat({ id: 4 }), "Material reativado."));
    const u = userEvent.setup();
    render(<Materiais />);
    await screen.findByText("Roldana para box");
    await u.click(screen.getByRole("checkbox", { name: "Mostrar inativos" }));
    await u.click(screen.getByRole("button", { name: "Abrir Kit antigo" }));
    await u.click(screen.getByRole("button", { name: "Reativar" }));
    await waitFor(() => expect(reativar).toHaveBeenCalledWith(4));
  });

  it("sem conexão, inativar e remover avisam sem chamar a API", async () => {
    const inativar = vi.spyOn(api, "inativarMaterial");
    const u = await abrir("Roldana para box");
    vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    await u.click(screen.getByRole("button", { name: "Inativar" }));
    expect(screen.getAllByText("Sem conexão. Conecte-se para alterar materiais.").length).toBeGreaterThan(0);
    expect(inativar).not.toHaveBeenCalled();
  });

  it("novo material cadastra e recarrega a lista", async () => {
    const u = userEvent.setup();
    const criar = vi.spyOn(api, "criarMaterial").mockResolvedValue(ok(mat({ id: 9 }), "Material cadastrado."));
    render(<Materiais />);
    await screen.findByText("Roldana para box");
    await u.click(screen.getByRole("button", { name: "+ Novo material" }));
    await u.type(screen.getByLabelText("Nome"), "Vidro novo");
    await u.selectOptions(screen.getByLabelText("Categoria"), "VIDRO");
    await u.type(screen.getByLabelText(/Preço/), "380,00");
    await u.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(criar).toHaveBeenCalledWith({ nome: "Vidro novo", categoria: "VIDRO", unidade: "M2", preco: "380.00", espessuraMm: null, temperado: false }));
    await waitFor(() => expect(api.listarMateriais).toHaveBeenCalledTimes(2));
  });
});
