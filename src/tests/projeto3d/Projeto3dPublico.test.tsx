import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Projeto3dPublico from "@/components/projeto3d/Projeto3dPublico";
import * as webgl from "@/lib/projeto3d/webgl";
import { AMBIENTE, projeto, redeFalsa, TOKEN } from "./apoio";

vi.mock("@/components/projeto3d/Cena3d", () => ({
  default: (p: { item: { rotulo: string }; ambiente?: { fotoUrl: string }; reinicio: number }) => (
    <div data-testid="cena" data-item={p.item.rotulo} data-ambiente={p.ambiente?.fotoUrl ?? ""} data-reinicio={p.reinicio} />
  ),
}));

const ok = (extra: Record<string, unknown> = {}) => [{ caminho: /projeto-3d\/A+$/, responder: () => ({ status: 200, corpo: { dados: projeto(extra) } }) }];

beforeEach(() => {
  vi.spyOn(webgl, "temWebgl").mockReturnValue(true);
});
afterEach(() => vi.restoreAllMocks());

describe("página pública do projeto 3D (CA-4, CA-5, FR-017)", () => {
  it("mostra o modelo, a empresa, as medidas e o aviso de ilustração, sem dados pessoais", async () => {
    redeFalsa(ok());
    render(<Projeto3dPublico token={TOKEN} />);
    expect(await screen.findByTestId("cena")).toHaveAttribute("data-item", "Janela de correr 2 folhas");
    expect(screen.getByText("Ilustração gerada a partir das medidas do orçamento. Cores e acabamentos podem variar.")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Arte Vidros" })).toBeInTheDocument();
    expect(screen.getByText(/150 cm/)).toBeInTheDocument();
    expect(screen.getAllByText(/Temperado incolor 8mm/).length).toBeGreaterThan(0);
  });

  it("vários itens: seletor 'Item 1 de 3' troca o modelo", async () => {
    redeFalsa(ok());
    render(<Projeto3dPublico token={TOKEN} />);
    const seletor = await screen.findByRole("combobox", { name: "Item" });
    expect(within(seletor).getAllByRole("option").map((o) => o.textContent)).toEqual(["Item 1 de 3", "Item 2 de 3", "Item 3 de 3"]);
    await userEvent.selectOptions(seletor, "Item 3 de 3");
    expect(screen.getByTestId("cena")).toHaveAttribute("data-item", "Porta de giro");
  });

  it("um item só: sem seletor", async () => {
    redeFalsa(ok({ itens: [projeto().itens[0]] }));
    render(<Projeto3dPublico token={TOKEN} />);
    await screen.findByTestId("cena");
    expect(screen.queryByRole("combobox", { name: "Item" })).not.toBeInTheDocument();
  });

  it("'Reiniciar vista' reinicia a câmera", async () => {
    redeFalsa(ok());
    render(<Projeto3dPublico token={TOKEN} />);
    const cena = await screen.findByTestId("cena");
    expect(cena).toHaveAttribute("data-reinicio", "0");
    await userEvent.click(screen.getByRole("button", { name: "Reiniciar vista" }));
    expect(screen.getByTestId("cena")).toHaveAttribute("data-reinicio", "1");
  });

  it("sem foto e posição não oferece 'Ver no ambiente' (CA-7)", async () => {
    redeFalsa(ok());
    render(<Projeto3dPublico token={TOKEN} />);
    await screen.findByTestId("cena");
    expect(screen.queryByRole("button", { name: "Ver no ambiente" })).not.toBeInTheDocument();
  });

  it("com ambiente oferece 'Ver no ambiente' e mostra o item escolhido sobre a foto (CA-6)", async () => {
    redeFalsa(ok({ ambiente: AMBIENTE }));
    render(<Projeto3dPublico token={TOKEN} />);
    await screen.findByTestId("cena");
    await userEvent.click(screen.getByRole("button", { name: "Ver no ambiente" }));
    const cena = screen.getByTestId("cena");
    expect(cena).toHaveAttribute("data-item", "Vidro Espelho 4mm");
    expect(cena).toHaveAttribute("data-ambiente", `/api/publico/projeto-3d/${TOKEN}/foto`);
    expect(screen.queryByRole("combobox", { name: "Item" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Ver só a peça" }));
    expect(screen.getByTestId("cena")).toHaveAttribute("data-ambiente", "");
  });

  it("sem WebGL avisa, lista as medidas e não oferece o ambiente", async () => {
    vi.spyOn(webgl, "temWebgl").mockReturnValue(false);
    redeFalsa(ok({ ambiente: AMBIENTE }));
    render(<Projeto3dPublico token={TOKEN} />);
    expect(await screen.findByText("Este aparelho não consegue mostrar o 3D. Veja as medidas abaixo.")).toBeInTheDocument();
    expect(screen.queryByTestId("cena")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ver no ambiente" })).not.toBeInTheDocument();
    expect(screen.getByText(/150 cm/)).toBeInTheDocument();
  });

  it("link inválido, sem conexão e erro mostram as mensagens exatas", async () => {
    redeFalsa([{ caminho: /projeto-3d\//, responder: () => ({ status: 404, corpo: { mensagem: "Link inválido ou expirado." } }) }]);
    const a = render(<Projeto3dPublico token={TOKEN} />);
    expect(await screen.findByText("Link inválido ou expirado.")).toBeInTheDocument();
    a.unmount();
    vi.restoreAllMocks();
    vi.spyOn(webgl, "temWebgl").mockReturnValue(true);
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("x"));
    const b = render(<Projeto3dPublico token={TOKEN} />);
    expect(await screen.findByText("Sem conexão. A visualização 3D exige conexão.")).toBeInTheDocument();
    b.unmount();
    vi.restoreAllMocks();
    vi.spyOn(webgl, "temWebgl").mockReturnValue(true);
    redeFalsa([{ caminho: /projeto-3d\//, responder: () => ({ status: 500, corpo: {} }) }]);
    render(<Projeto3dPublico token={TOKEN} />);
    expect(await screen.findByText("Não foi possível carregar o projeto. Tente novamente.")).toBeInTheDocument();
  });

  it("'Tentar novamente' busca outra vez", async () => {
    let n = 0;
    redeFalsa([{ caminho: /projeto-3d\//, responder: () => (++n === 1 ? { status: 500, corpo: {} } : { status: 200, corpo: { dados: projeto() } }) }]);
    render(<Projeto3dPublico token={TOKEN} />);
    await userEvent.click(await screen.findByRole("button", { name: "Tentar novamente" }));
    await waitFor(() => expect(screen.getByTestId("cena")).toBeInTheDocument());
  });

  it("não usa nenhum dado de sessão do sistema nem pede autorização", async () => {
    window.localStorage.setItem("vidro-offline:clientes", "{}");
    const { pedidos } = redeFalsa(ok());
    render(<Projeto3dPublico token={TOKEN} />);
    await screen.findByTestId("cena");
    expect(pedidos).toHaveLength(1);
    expect(pedidos[0].caminho).toBe(`/api/publico/projeto-3d/${TOKEN}`);
    expect(JSON.stringify(pedidos[0].init?.headers ?? {})).not.toMatch(/bearer/i);
  });
});
