import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import DesenhoPeca from "@/components/orcamento/DesenhoPeca";
import ItemVidro from "@/components/orcamento/ItemVidro";
import type { ItemLocal } from "@/lib/orcamentos/tipos";
import { MATERIAIS } from "./apoio";

const vidros = MATERIAIS.filter((m) => m.ativo && m.categoria === "VIDRO");
const item = (extra: Partial<ItemLocal> = {}): ItemLocal => ({
  idLocal: "i1",
  tipo: "VIDRO",
  materialId: 2,
  larguraCm: "120,0",
  alturaCm: "190,0",
  quantidade: "1",
  ...extra,
});

function renderizar(extra: Partial<React.ComponentProps<typeof ItemVidro>> = {}) {
  const onAlterar = vi.fn();
  const onRemover = vi.fn();
  render(
    <ItemVidro
      indice={0}
      item={item()}
      vidros={vidros}
      material={vidros[1]}
      erros={{}}
      area="2.2800"
      valor="866.40"
      podeRemover
      somenteLeitura={false}
      onAlterar={onAlterar}
      onRemover={onRemover}
      {...extra}
    />,
  );
  return { onAlterar, onRemover };
}

describe("Item de vidro (CA-2 e CA-3)", () => {
  it("mostra o desenho proporcional, as medidas e o valor do item", () => {
    renderizar();
    expect(screen.getByText("Item 1")).toBeInTheDocument();
    expect(screen.getByText("120,0 x 190,0 cm")).toBeInTheDocument();
    expect(screen.getByText("R$ 866,40")).toBeInTheDocument();
    expect(screen.getByText(/2,28 m²/)).toBeInTheDocument();
    expect(document.querySelector("svg.desenho-peca")).not.toBeNull();
  });

  it("o botão Remover aparece só quando há mais de um item", async () => {
    const { onRemover } = renderizar();
    await userEvent.click(screen.getByRole("button", { name: "Remover" }));
    expect(onRemover).toHaveBeenCalledTimes(1);
  });

  it("o último item não tem botão Remover", () => {
    renderizar({ podeRemover: false });
    expect(screen.queryByRole("button", { name: "Remover" })).toBeNull();
  });

  it("digitar largura com vírgula avisa a alteração e só aceita uma casa decimal", async () => {
    const { onAlterar } = renderizar({ item: item({ larguraCm: "" }) });
    fireEvent.change(screen.getByLabelText("Largura (cm)"), { target: { value: "120,55" } });
    expect(onAlterar).toHaveBeenLastCalledWith({ larguraCm: "120,5" });
  });

  it("troca o tipo de vidro", async () => {
    const { onAlterar } = renderizar();
    await userEvent.selectOptions(screen.getByLabelText("Vidro"), "Espelho 4mm");
    expect(onAlterar).toHaveBeenCalledWith({ materialId: 3 });
  });

  it("campo incompleto mostra o erro depois de sair dele e o item fica sem valor", async () => {
    renderizar({ item: item({ larguraCm: "" }), erros: { largura: "Informe a largura." }, valor: null, area: null });
    expect(screen.queryByText("Informe a largura.")).toBeNull();
    await userEvent.click(screen.getByLabelText("Largura (cm)"));
    await userEvent.tab();
    expect(screen.getByText("Informe a largura.")).toBeInTheDocument();
    expect(screen.queryByText(/R\$/)).toBeNull();
  });

  it("material inativo mostra o aviso e mantém o nome", () => {
    renderizar({ material: { ...vidros[0], ativo: false, id: 4, nome: "Vidro antigo" }, item: item({ materialId: 4 }) });
    expect(screen.getByText("Material inativo. Escolha outro tipo de vidro.")).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Vidro antigo" })).toBeInTheDocument();
  });

  it("somente leitura desabilita os campos e esconde Remover", () => {
    renderizar({ somenteLeitura: true });
    expect(screen.getByLabelText("Largura (cm)")).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Remover" })).toBeNull();
  });
});

describe("Desenho da peça", () => {
  const proporcao = () => {
    const r = document.querySelector("[data-parte='peca']") as SVGRectElement;
    return Number(r.getAttribute("width")) / Number(r.getAttribute("height"));
  };

  it("mantém a proporção entre largura e altura", () => {
    const { unmount } = render(<DesenhoPeca larguraCm="200" alturaCm="100" />);
    expect(proporcao()).toBeCloseTo(2, 1);
    unmount();
    render(<DesenhoPeca larguraCm="50" alturaCm="100" />);
    expect(proporcao()).toBeCloseTo(0.5, 1);
  });

  it("com medida inválida desenha um quadro padrão", () => {
    render(<DesenhoPeca larguraCm="" alturaCm="abc" />);
    expect(document.querySelector("[data-parte='peca']")).not.toBeNull();
  });
});
