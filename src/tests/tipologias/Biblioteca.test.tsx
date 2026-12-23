import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Biblioteca from "@/components/tipologias/Biblioteca";
import * as sessao from "@/lib/auth/sessao";
import { gravarTipologiasLocais } from "@/lib/tipologias/cache";
import { AMOSTRA, linha, tip } from "./apoio";

const mocks = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

function servidor(tipologias: unknown, linhas: unknown = []) {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (url) => {
    const dados = String(url).includes("tipologias") ? tipologias : linhas;
    return new Response(JSON.stringify({ sucesso: true, mensagem: "ok", dados }), { status: 200, headers: { "Content-Type": "application/json" } });
  });
}

beforeEach(() => {
  mocks.push.mockReset();
  vi.spyOn(sessao, "obterToken").mockReturnValue("jwt");
});
afterEach(() => vi.restoreAllMocks());

describe("Biblioteca", () => {
  it("mostra os cartões e filtra sem nova chamada de rede", async () => {
    const f = servidor(AMOSTRA);
    render(<Biblioteca />);
    expect(await screen.findAllByRole("article")).toHaveLength(12);
    const chamadas = f.mock.calls.length;
    await userEvent.click(screen.getByRole("button", { name: "Vidro comum" }));
    expect(screen.getAllByRole("article")).toHaveLength(2);
    await userEvent.click(screen.getByRole("button", { name: "Todas" }));
    expect(screen.getAllByRole("article")).toHaveLength(12);
    expect(f.mock.calls.length).toBe(chamadas);
  });

  it("filtro sem resultado mostra a mensagem", async () => {
    servidor(AMOSTRA.filter((t) => t.categoria !== "ALUMINIO"));
    render(<Biblioteca />);
    await screen.findAllByRole("article");
    await userEvent.click(screen.getByRole("button", { name: "Alumínio" }));
    expect(screen.getByText("Nenhuma tipologia nesta categoria.")).toBeInTheDocument();
  });

  it("Minhas vazio orienta e o botão Nova tipologia abre o cadastro", async () => {
    servidor(AMOSTRA);
    render(<Biblioteca />);
    await screen.findAllByRole("article");
    await userEvent.click(screen.getByRole("button", { name: "Minhas" }));
    expect(screen.getByText('Você ainda não cadastrou tipologias. Toque em "+ Nova tipologia".')).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "+ Nova tipologia" })).toHaveAttribute("href", "/sistema/tipologias/nova");
  });

  it("mostra a etiqueta Minha e as linhas no filtro Alumínio", async () => {
    servidor([tip(20, "Veneziana", { propria: true }), ...AMOSTRA], [linha(1, "Suprema 25")]);
    render(<Biblioteca />);
    await screen.findAllByRole("article");
    expect(screen.getByText("Minha")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Alumínio" }));
    const painel = screen.getByRole("region", { name: "Linhas de alumínio" });
    expect(within(painel).getByText("Suprema 25")).toBeInTheDocument();
  });

  it("Usar abre um único orçamento novo com a tipologia", async () => {
    servidor(AMOSTRA);
    render(<Biblioteca />);
    const cartao = (await screen.findAllByRole("article"))[0];
    const usar = within(cartao).getByRole("button", { name: "Usar" });
    await userEvent.dblClick(usar);
    expect(mocks.push).toHaveBeenCalledTimes(1);
    expect(mocks.push).toHaveBeenCalledWith("/sistema/orcamentos/novo?tipologia=1");
  });

  it("falha de carga mostra a mensagem e Tentar de novo, mantendo a lista local", async () => {
    gravarTipologiasLocais(AMOSTRA);
    const f = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 500 }));
    render(<Biblioteca />);
    expect(await screen.findByText(/Não foi possível carregar as tipologias\. Tente de novo\./)).toBeInTheDocument();
    expect(screen.getAllByRole("article")).toHaveLength(12);
    f.mockImplementation(async (url) =>
      new Response(JSON.stringify({ sucesso: true, mensagem: "ok", dados: String(url).includes("tipologias") ? AMOSTRA : [] }), { status: 200 }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    await waitFor(() => expect(screen.queryByText(/Não foi possível carregar/)).toBeNull());
  });

  it("sem conexão e sem cópia mostra a mensagem de conexão", async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    render(<Biblioteca />);
    expect(await screen.findByText(/Sem conexão e sem biblioteca salva neste aparelho\. Conecte-se uma vez para carregar\./)).toBeInTheDocument();
  });

  it("sem conexão usa a biblioteca guardada", async () => {
    gravarTipologiasLocais(AMOSTRA);
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    render(<Biblioteca />);
    expect(await screen.findAllByRole("article")).toHaveLength(12);
    expect(screen.getByText("Sem conexão. Usando a biblioteca guardada neste aparelho.")).toBeInTheDocument();
  });
});
