import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ListaCompras from "@/components/compras/ListaCompras";
import * as api from "@/lib/compras/api";
import * as arquivo from "@/lib/entregarArquivo";
import { APROVADOS, falha, lista, ok, preparar } from "./compras/apoio";

beforeEach(() => {
  preparar();
  vi.spyOn(api, "listarAprovados").mockResolvedValue(ok(APROVADOS));
  vi.spyOn(api, "buscarLista").mockImplementation(async (_id, abater) => ok(lista(abater)));
});

async function abrir(id = "144") {
  const u = userEvent.setup();
  render(<ListaCompras />);
  await u.selectOptions(await screen.findByLabelText("Orçamento aprovado"), id);
  await screen.findByText("Fornecedor Exemplo de Alumínio");
  return u;
}

describe("Lista de compras (Cenários 1 e 4)", () => {
  it("o seletor lista só os orçamentos aprovados, pelo número, sem nome de cliente", async () => {
    render(<ListaCompras />);
    const sel = await screen.findByLabelText("Orçamento aprovado");
    expect(within(sel).getAllByRole("option").map((o) => o.textContent)).toEqual(["Escolha o orçamento", "#0144", "#0150"]);
    expect(api.listarAprovados).toHaveBeenCalled();
  });

  it("mostra os grupos por fornecedor com quantidade, unidade, preço, subtotal e totais (FR-001, FR-005)", async () => {
    await abrir();
    const g1 = screen.getByRole("region", { name: "Fornecedor Exemplo de Alumínio" });
    expect(within(g1).getByText("Perfil marco Suprema 25 (6 m)")).toBeInTheDocument();
    expect(g1).toHaveTextContent("Necessário: 5 barra");
    expect(g1).toHaveTextContent("Em estoque: 2 barra");
    expect(g1).toHaveTextContent("A comprar: 3 barra");
    expect(g1).toHaveTextContent("R$ 180,00");
    expect(g1).toHaveTextContent("Subtotal: R$ 540,00");
    expect(g1).toHaveTextContent("Total do fornecedor: R$ 540,00");
    const g2 = screen.getByRole("region", { name: "Vidraçaria Exemplo" });
    expect(g2).toHaveTextContent("A comprar: 7,50 m²");
    expect(g2).toHaveTextContent("Total do fornecedor: R$ 1.125,00");
    expect(screen.getByText("Total geral: R$ 1.665,00")).toBeInTheDocument();
  });

  it("o grupo Sem fornecedor fica por último, com o aviso no topo e a linha Material não cadastrado (FR-008, FR-017)", async () => {
    await abrir();
    expect(screen.getByRole("status", { name: "Avisos" })).toHaveTextContent("1 material sem fornecedor.");
    const grupos = screen.getAllByRole("region").map((r) => r.getAttribute("aria-label"));
    expect(grupos.at(-1)).toBe("Sem fornecedor");
    const sem = screen.getByRole("region", { name: "Sem fornecedor" });
    expect(sem).toHaveTextContent("Perfil sem cadastro");
    expect(sem).toHaveTextContent("Material não cadastrado");
    expect(sem).toHaveTextContent("R$ 0,00");
  });

  it("orçamento recusado pela API mostra a mensagem exata e nenhuma lista", async () => {
    vi.mocked(api.buscarLista).mockResolvedValue(falha("A lista de compras só pode ser gerada para orçamento aprovado.", "recusada"));
    const u = userEvent.setup();
    render(<ListaCompras />);
    await u.selectOptions(await screen.findByLabelText("Orçamento aprovado"), "144");
    expect(await screen.findByRole("alert")).toHaveTextContent("A lista de compras só pode ser gerada para orçamento aprovado.");
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });

  it("sem aprovados mostra o vazio", async () => {
    vi.mocked(api.listarAprovados).mockResolvedValue(ok([]));
    render(<ListaCompras />);
    expect(await screen.findByText("Nenhum orçamento aprovado ainda.")).toBeInTheDocument();
  });

  it("abre direto o orçamento vindo do atalho do relatório", async () => {
    render(<ListaCompras orcamentoInicial={144} />);
    expect(await screen.findByText("Fornecedor Exemplo de Alumínio")).toBeInTheDocument();
    expect(api.buscarLista).toHaveBeenCalledWith(144, true);
  });
});

describe("Abater do estoque (Cenário 3)", () => {
  it("vem ligada e avisa que o estoque não é reservado", async () => {
    await abrir();
    expect(screen.getByLabelText("Abater do estoque")).toBeChecked();
    expect(screen.getByRole("status", { name: "Avisos" })).toHaveTextContent("Estoque não é reservado entre orçamentos.");
    expect(api.buscarLista).toHaveBeenLastCalledWith(144, true);
  });

  it("desligar recarrega com abaterEstoque falso e oculta Em estoque e A comprar", async () => {
    const u = await abrir();
    await u.click(screen.getByLabelText("Abater do estoque"));
    await waitFor(() => expect(api.buscarLista).toHaveBeenLastCalledWith(144, false));
    const g1 = await screen.findByText("Total geral: R$ 2.025,00");
    expect(g1).toBeInTheDocument();
    const reg = screen.getByRole("region", { name: "Fornecedor Exemplo de Alumínio" });
    expect(reg).toHaveTextContent("Quantidade: 5 barra");
    expect(reg).not.toHaveTextContent("Em estoque");
    expect(reg).not.toHaveTextContent("A comprar");
  });
});

describe("Exportar para Excel (Cenário 2)", () => {
  it("baixa o arquivo com a mesma chave de estoque e entrega o .xlsx", async () => {
    const blob = new Blob(["x"]);
    vi.spyOn(api, "baixarExcel").mockResolvedValue({ ok: true, blob, nome: "lista-compras-orcamento-0144.xlsx" });
    const entrega = vi.spyOn(arquivo, "entregarArquivo").mockResolvedValue("ok");
    const u = await abrir();
    await u.click(screen.getByRole("button", { name: "Exportar para Excel" }));
    await waitFor(() => expect(entrega).toHaveBeenCalled());
    expect(api.baixarExcel).toHaveBeenCalledWith(144, true);
    expect(entrega.mock.calls[0][1]).toBe("lista-compras-orcamento-0144.xlsx");
    expect(entrega.mock.calls[0][3]).toBe("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  });

  it("falha mostra a mensagem e a lista permanece", async () => {
    vi.spyOn(api, "baixarExcel").mockResolvedValue({ ok: false, tipo: "falha", mensagem: "Não foi possível gerar o arquivo. Tente novamente." });
    const u = await abrir();
    await u.click(screen.getByRole("button", { name: "Exportar para Excel" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível gerar o arquivo. Tente novamente.");
    expect(screen.getByText("Fornecedor Exemplo de Alumínio")).toBeInTheDocument();
  });
});

describe("Sem conexão (FR-012)", () => {
  it("avisa, não consulta a API e desabilita as ações", async () => {
    vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    render(<ListaCompras orcamentoInicial={144} />);
    expect(await screen.findByText("Sem conexão. A lista de compras exige conexão.")).toBeInTheDocument();
    expect(api.buscarLista).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Exportar para Excel" })).toBeDisabled();
  });
});
