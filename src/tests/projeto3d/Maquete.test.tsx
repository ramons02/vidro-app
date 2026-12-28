import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ListaFerragens from "@/components/projeto3d/ListaFerragens";
import MaqueteSistema from "@/components/projeto3d/MaqueteSistema";
import PosicionarAmbiente from "@/components/projeto3d/PosicionarAmbiente";
import * as sessao from "@/lib/auth/sessao";
import Projeto3dPublico from "@/components/projeto3d/Projeto3dPublico";
import * as webgl from "@/lib/projeto3d/webgl";
import { dto } from "../orcamento/apoio";
import { projeto, redeFalsa, TOKEN } from "./apoio";
import { CASOS } from "./casos";

vi.mock("@/components/projeto3d/Cena3d", () => ({
  default: (p: { item: { rotulo: string }; como?: string | null; estilo?: string | null; explodir?: boolean }) => (
    <div data-testid="cena-peca" data-item={p.item.rotulo} data-como={p.como ?? ""} data-estilo={p.estilo ?? ""} data-explodir={String(!!p.explodir)} />
  ),
}));

const janela = CASOS[0].item;

vi.mock("next/link", () => ({ default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }));

beforeEach(() => {
  vi.spyOn(sessao, "obterToken").mockReturnValue("jwt");
  vi.spyOn(webgl, "temWebgl").mockReturnValue(true);
});
afterEach(() => vi.restoreAllMocks());

describe("ListaFerragens (FR-005, FR-006)", () => {
  it("tabela com legenda, grupos e quantidades por peça e no item, rotulada como sugerida", () => {
    render(<ListaFerragens item={{ ...janela, quantidade: 2 }} />);
    expect(screen.getByRole("heading", { name: "Ferragens e perfis" })).toBeInTheDocument();
    expect(screen.getByText("Lista sugerida para este modelo. Confirme as ferragens reais antes de comprar.")).toBeInTheDocument();
    const tabela = screen.getByRole("table", { name: /janela de correr, 2 peças no item/i });
    const linha = within(tabela).getByRole("row", { name: /^Roldana/ });
    expect(within(linha).getAllByRole("cell").map((c) => c.textContent)).toEqual(["4", "8"]);
    expect(within(tabela).getByRole("rowheader", { name: "Fecho" })).toBeInTheDocument();
    expect(within(tabela).getByRole("rowheader", { name: "Trilho superior de alumínio" })).toBeInTheDocument();
    expect(within(tabela).queryByRole("rowheader", { name: "Perfil do marco" })).not.toBeInTheDocument();
    expect(within(tabela).queryByRole("columnheader", { name: "Material cadastrado" })).not.toBeInTheDocument();
  });

  it("não traz preço, custo nem dado do cliente", () => {
    const { container } = render(<ListaFerragens item={janela} />);
    expect(container.textContent).not.toMatch(/R\$|pre[cç]o|custo|cliente|fornecedor/i);
  });

  it("no sistema mostra o material cadastrado parecido e 'Não cadastrado' para o resto", () => {
    render(<ListaFerragens item={janela} materiais={[{ nome: "Roldana dupla", categoria: "FERRAGEM" }]} />);
    expect(screen.getByRole("columnheader", { name: "Material cadastrado" })).toBeInTheDocument();
    expect(within(screen.getByRole("row", { name: /^Roldana/ })).getByText("Roldana dupla")).toBeInTheDocument();
    expect(within(screen.getByRole("row", { name: /^Fecho/ })).getByText("Não cadastrado")).toBeInTheDocument();
  });

  it("com os cortes do orçamento, os perfis vêm deles", () => {
    render(<ListaFerragens item={janela} cortes={[{ peca: "Marco horizontal", perfil: "Linha 25", quantidade: 4, medidaCm: "150.0" }]} />);
    expect(screen.getByText("Os perfis vêm do orçamento; as ferragens são sugeridas para este modelo. Confirme antes de comprar.")).toBeInTheDocument();
    expect(screen.getByRole("rowheader", { name: /Marco horizontal \(Linha 25\)/ })).toBeInTheDocument();
  });

  it("toda família gera uma lista com ferragem ou fixador", () => {
    for (const c of CASOS) {
      const { unmount, container } = render(<ListaFerragens item={c.item} />);
      expect(container.querySelectorAll("tbody tr").length, c.titulo).toBeGreaterThan(3);
      unmount();
    }
  });
});

describe("página pública com a maquete", () => {
  const ok = [{ caminho: /projeto-3d\/A+$/, responder: () => ({ status: 200, corpo: { dados: projeto({ itens: [{ ...janela, modelo: "JANELA", categoria: "ALUMINIO" }] }) } }) }];

  it("mostra a lista de ferragens e 'Afastar as peças' liga e desliga a visão explodida", async () => {
    redeFalsa(ok);
    render(<Projeto3dPublico token={TOKEN} />);
    const cena = await screen.findByTestId("cena-peca");
    expect(screen.getByRole("heading", { name: "Ferragens e perfis" })).toBeInTheDocument();
    const botao = screen.getByRole("button", { name: "Afastar as peças" });
    expect(botao).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(botao);
    expect(botao).toHaveAttribute("aria-pressed", "true");
    expect(cena).toHaveAttribute("data-explodir", "true");
    await userEvent.click(botao);
    expect(cena).toHaveAttribute("data-explodir", "false");
  });

  it("sem WebGL, as medidas e a lista aparecem em texto", async () => {
    vi.spyOn(webgl, "temWebgl").mockReturnValue(false);
    redeFalsa(ok);
    render(<Projeto3dPublico token={TOKEN} />);
    expect(await screen.findByText("Este aparelho não consegue mostrar o 3D. Veja as medidas abaixo.")).toBeInTheDocument();
    expect(screen.getByText(/150 cm/)).toBeInTheDocument();
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Afastar as peças" })).not.toBeInTheDocument();
  });
});

describe("maquete no sistema (FR-007, FR-010)", () => {
  const itens = [
    { id: 1, item: janela, cortes: null },
    { id: 2, item: CASOS[21].item, cortes: null },
  ];
  const rede = () =>
    redeFalsa([{ caminho: /\/api\/materiais$/, responder: () => ({ status: 200, corpo: { dados: [{ nome: "Fecho caracol", categoria: "ACESSORIO", ativo: true }, { nome: "Roldana antiga", categoria: "FERRAGEM", ativo: false }] } }) }]);

  it("'Ver como' troca o modelo só na tela e o vínculo vem de Materiais ativos", async () => {
    rede();
    render(<MaqueteSistema itens={itens} webgl onFalha={() => {}} />);
    const cena = await screen.findByTestId("cena-peca");
    expect(cena).toHaveAttribute("data-como", "");
    await waitFor(() => expect(within(screen.getByRole("row", { name: /^Fecho/ })).getByText("Fecho caracol")).toBeInTheDocument());
    expect(within(screen.getByRole("row", { name: /^Roldana/ })).getByText("Não cadastrado")).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText("Ver como"), "Portas: Porta camarão");
    expect(screen.getByTestId("cena-peca")).toHaveAttribute("data-como", "porta-camarao");
    expect(screen.getByText(/Visualização em outro modelo ou estilo, sem gravar/)).toBeInTheDocument();
    expect(screen.getByRole("rowheader", { name: "Dobradiça vidro com vidro" })).toBeInTheDocument();
  });

  it("'Estilo' mostra o do item e troca só na tela, com a lista acompanhando", async () => {
    rede();
    render(<MaqueteSistema itens={itens} webgl onFalha={() => {}} />);
    const cena = await screen.findByTestId("cena-peca");
    expect(cena).toHaveAttribute("data-estilo", "");
    const seletor = screen.getByLabelText("Estilo");
    expect(within(seletor).getByRole("option", { name: "Do item: Vidro temperado (Blindex)" })).toBeInTheDocument();
    expect(screen.getByRole("rowheader", { name: "Trilho superior de alumínio" })).toBeInTheDocument();
    expect(screen.queryByRole("rowheader", { name: "Perfil do marco" })).not.toBeInTheDocument();
    await userEvent.selectOptions(seletor, "Esquadria de alumínio");
    expect(screen.getByTestId("cena-peca")).toHaveAttribute("data-estilo", "aluminio");
    expect(screen.getByRole("rowheader", { name: "Perfil do marco" })).toBeInTheDocument();
    expect(screen.getByText(/Visualização em outro modelo ou estilo, sem gravar/)).toBeInTheDocument();
  });

  it("escolher outro item volta ao modelo do item", async () => {
    rede();
    render(<MaqueteSistema itens={itens} webgl onFalha={() => {}} />);
    await userEvent.selectOptions(await screen.findByLabelText("Ver como"), "Box: Box frontal");
    await userEvent.selectOptions(screen.getByLabelText("Estilo"), "Esquadria de alumínio");
    await userEvent.selectOptions(screen.getByLabelText("Item da maquete"), "1");
    expect(screen.getByTestId("cena-peca")).toHaveAttribute("data-estilo", "");
    expect(screen.getByTestId("cena-peca")).toHaveAttribute("data-como", "");
    expect(screen.getByTestId("cena-peca")).toHaveAttribute("data-item", itens[1].item.rotulo);
  });

  it("sem WebGL mostra o aviso e a lista", async () => {
    rede();
    render(<MaqueteSistema itens={itens} webgl={false} onFalha={() => {}} />);
    expect(await screen.findByText("Este aparelho não consegue mostrar o 3D. Veja as medidas abaixo.")).toBeInTheDocument();
    expect(screen.getByRole("table")).toBeInTheDocument();
  });
});

describe("tela do 3D do orçamento (o print do pedido)", () => {
  it("mostra a maquete e a lista mesmo sem foto do local", async () => {
    redeFalsa([
      { caminho: /orcamentos\/41$/, responder: () => ({ status: 200, corpo: { dados: dto({ idLocal: "x", status: "ENVIADO" }) } }) },
      { caminho: /orcamentos\/41\/projeto-3d$/, responder: () => ({ status: 200, corpo: { dados: { estado: "VIGENTE", url: "https://x/3d/A", foto: null, posicao: null } } }) },
      { caminho: /\/api\/tipologias$/, responder: () => ({ status: 200, corpo: { dados: [] } }) },
      { caminho: /\/api\/materiais$/, responder: () => ({ status: 200, corpo: { dados: [] } }) },
    ]);
    render(<PosicionarAmbiente referencia="41" />);
    expect(await screen.findByRole("heading", { name: "Maquete 3D da peça" })).toBeInTheDocument();
    expect(screen.getByTestId("cena-peca")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Ferragens e perfis" })).toBeInTheDocument();
  });
});
