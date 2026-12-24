import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Inicio from "@/components/inicio/Inicio";
import * as sessao from "@/lib/auth/sessao";
import { gravarResumoLocal } from "@/lib/inicio/resumoLocal";
import { gravarRascunho, novoRascunho } from "@/lib/orcamentos/local";
import { entrarComoPaulo, RESUMO, servidorInicio } from "./inicioApoio";

vi.mock("next/link", () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

beforeEach(() => entrarComoPaulo());
afterEach(() => vi.restoreAllMocks());

function offline() {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
}

describe("Início offline (FR-012, FR-018, CA-6)", () => {
  it("mostra o último resumo com Atualizado em, sem chamar a API", async () => {
    offline();
    gravarResumoLocal(RESUMO);
    const s = servidorInicio(() => ({ status: 200, corpo: { dados: RESUMO } }));
    render(<Inicio />);
    expect(await screen.findByText("R$ 38.450,00")).toBeInTheDocument();
    expect(screen.getByText("Atualizado em 23/12/2026 às 10:15")).toBeInTheDocument();
    expect(s.pedidos.filter((p) => p.caminho === "/api/inicio")).toHaveLength(0);
    expect(screen.getByRole("heading", { level: 2, name: "Olá, Paulo" })).toBeInTheDocument();
  });

  it("sem resumo guardado avisa para conectar uma vez e mantém os atalhos", () => {
    offline();
    render(<Inicio />);
    expect(screen.getByText("Sem resumo guardado neste aparelho. Conecte-se uma vez para carregar.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Orçamento" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Calculadora" })).toBeInTheDocument();
  });

  it("rascunho pendente fica no topo, a Agenda e o orçamento do servidor pedem conexão", async () => {
    offline();
    gravarResumoLocal(RESUMO);
    gravarRascunho(novoRascunho({ clienteId: 12, clienteNome: "Beatriz Local", descricao: "Obra nova", percentualInstalacao: "15", validadeDias: "15", item: { materialId: 2, larguraCm: "120,0", alturaCm: "190,0", quantidade: "1" } }));
    render(<Inicio />);
    await screen.findByText("R$ 38.450,00");
    const card = screen.getByRole("region", { name: "Últimos orçamentos" });
    const itens = within(card).getAllByRole("listitem");
    expect(within(itens[0]).getByText("Beatriz Local")).toBeInTheDocument();
    expect(within(itens[0]).getByText("Aguardando sincronização")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Agenda" }));
    expect(screen.getAllByText("Esta ação precisa de conexão.").length).toBeGreaterThan(0);
    await userEvent.click(within(itens[1]).getByRole("button"));
    expect(within(card).getByText("Esta ação precisa de conexão.")).toBeInTheDocument();
  });

  it("com conexão mas sem rede de verdade (falha de rede) usa o resumo guardado", async () => {
    gravarResumoLocal(RESUMO);
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("falhou"));
    render(<Inicio />);
    expect(await screen.findByText("Atualizado em 23/12/2026 às 10:15")).toBeInTheDocument();
    expect(screen.getByText("R$ 38.450,00")).toBeInTheDocument();
  });

  it("com a sessão guardada ainda sem renovar usa o resumo guardado e não encerra a sessão", async () => {
    gravarResumoLocal(RESUMO);
    const real = sessao.useSessao;
    vi.spyOn(sessao, "useSessao").mockImplementation(() => ({ ...real(), semRede: true }));
    const expirar = vi.spyOn(sessao, "expirarSessao").mockImplementation(() => undefined);
    const s = servidorInicio(() => ({ status: 200, corpo: { dados: RESUMO } }));
    render(<Inicio />);
    expect(await screen.findByText("Atualizado em 23/12/2026 às 10:15")).toBeInTheDocument();
    expect(s.pedidos.filter((p) => p.caminho === "/api/inicio")).toHaveLength(0);
    expect(expirar).not.toHaveBeenCalled();
  });
});
