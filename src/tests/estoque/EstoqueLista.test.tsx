import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import EstoqueLista from "@/components/estoque/EstoqueLista";
import { item, LISTA, preparar } from "./apoio";

function montar(p: Partial<React.ComponentProps<typeof EstoqueLista>> = {}) {
  const props: React.ComponentProps<typeof EstoqueLista> = {
    itens: LISTA.filter((i) => i.ativo),
    totalBaixos: 1,
    busca: "",
    onBusca: vi.fn(),
    somenteBaixos: false,
    onSomenteBaixos: vi.fn(),
    mostrarInativos: false,
    onMostrarInativos: vi.fn(),
    onAbrir: vi.fn(),
    ...p,
  };
  render(<EstoqueLista {...props} />);
  return props;
}

beforeEach(preparar);

describe("EstoqueLista", () => {
  it("mostra nome, unidade, quantidade e mínimo de cada item (CA-1)", () => {
    montar();
    const li = screen.getByText("Perfil travessa Suprema 25 (6 m)").closest("li") as HTMLElement;
    expect(li).toHaveTextContent("4 barra");
    expect(li).toHaveTextContent("Mínimo: 6 barra");
    expect(li).toHaveTextContent("Fornecedor Exemplo");
    const vidro = screen.getByText("Vidro incolor 8 mm").closest("li") as HTMLElement;
    expect(vidro).toHaveTextContent("12,5 m²");
    expect(vidro).toHaveTextContent("Mínimo: 5 m²");
  });

  it("marca Baixo só nos itens baixos (CA-3)", () => {
    montar();
    const baixo = screen.getByText("Perfil travessa Suprema 25 (6 m)").closest("li") as HTMLElement;
    expect(within(baixo).getByText("Baixo")).toBeInTheDocument();
    const normal = screen.getByText("Vidro incolor 8 mm").closest("li") as HTMLElement;
    expect(within(normal).queryByText("Baixo")).not.toBeInTheDocument();
  });

  it("aviso do topo no singular", () => {
    montar({ totalBaixos: 1 });
    expect(screen.getByRole("status")).toHaveTextContent("Atenção: 1 item abaixo do estoque mínimo");
  });

  it("aviso do topo no plural", () => {
    montar({ totalBaixos: 3 });
    expect(screen.getByRole("status")).toHaveTextContent("Atenção: 3 itens abaixo do estoque mínimo");
  });

  it("sem itens baixos não há aviso", () => {
    montar({ totalBaixos: 0 });
    expect(screen.queryByText(/abaixo do estoque mínimo/)).not.toBeInTheDocument();
  });

  it("busca e filtros chamam os callbacks", async () => {
    const u = userEvent.setup();
    const p = montar();
    await u.type(screen.getByLabelText("Buscar item"), "v");
    expect(p.onBusca).toHaveBeenCalledWith("v");
    await u.click(screen.getByLabelText("Somente itens baixos"));
    expect(p.onSomenteBaixos).toHaveBeenCalledWith(true);
    await u.click(screen.getByLabelText("Mostrar inativos"));
    expect(p.onMostrarInativos).toHaveBeenCalledWith(true);
  });

  it("abrir um item chama onAbrir com o id", async () => {
    const u = userEvent.setup();
    const p = montar();
    await u.click(screen.getByRole("button", { name: "Abrir Silicone neutro" }));
    expect(p.onAbrir).toHaveBeenCalledWith(3);
  });

  it("item inativo recebe a marca Inativo e não conta como baixo na linha", () => {
    montar({ itens: [item({ id: 4, nome: "Roldana antiga", ativo: false })] });
    const li = screen.getByText("Roldana antiga").closest("li") as HTMLElement;
    expect(within(li).getByText("Inativo")).toBeInTheDocument();
    expect(within(li).queryByText("Baixo")).not.toBeInTheDocument();
  });

  it("lista vazia mostra a mensagem", () => {
    montar({ itens: [], totalBaixos: 0 });
    expect(screen.getByText("Nenhum item no estoque.")).toBeInTheDocument();
  });
});
