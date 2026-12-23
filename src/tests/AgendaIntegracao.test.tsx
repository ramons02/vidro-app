import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AgendamentosDoOrcamento from "@/components/agenda/AgendamentosDoOrcamento";
import ProximosCompromissos from "@/components/agenda/ProximosCompromissos";
import * as sessao from "@/lib/auth/sessao";
import { servidorFalso } from "./orcamento/apoio";
import { compromisso, TRES } from "./agendaApoio";

beforeEach(() => vi.spyOn(sessao, "obterToken").mockReturnValue("jwt"));
afterEach(() => vi.restoreAllMocks());

describe("ProximosCompromissos (CA-4)", () => {
  it("pede o limite à API e mostra Hoje e Amanhã", async () => {
    const s = servidorFalso({ rotas: [{ metodo: "GET", caminho: /agendamentos\/proximos$/, responder: () => ({ status: 200, corpo: { dados: TRES } }) }] });
    render(<ProximosCompromissos limite={3} />);
    expect(await screen.findByText("Hoje, 14:00")).toBeInTheDocument();
    expect(screen.getByText("Amanhã, 08:30")).toBeInTheDocument();
    const urls = (s.spy.mock.calls as unknown[][]).map((c) => String(c[0]));
    expect(urls.some((u) => u.includes("/proximos?limite=3"))).toBe(true);
  });

  it("sem compromissos mostra a mensagem do estado vazio", async () => {
    servidorFalso({ rotas: [{ metodo: "GET", caminho: /agendamentos\/proximos$/, responder: () => ({ status: 200, corpo: { dados: [] } }) }] });
    render(<ProximosCompromissos />);
    expect(await screen.findByText("Nenhum compromisso marcado.")).toBeInTheDocument();
  });

  it("sem conexão avisa e não chama a API", async () => {
    const s = servidorFalso({ rotas: [] });
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    render(<ProximosCompromissos />);
    expect(await screen.findByText("Sem conexão. Conecte-se para usar a agenda.")).toBeInTheDocument();
    expect(s.pedidos).toHaveLength(0);
  });
});

describe("AgendamentosDoOrcamento (CA-5)", () => {
  it("mostra tipo, data e hora dos compromissos agendados do orçamento", async () => {
    const s = servidorFalso({
      rotas: [
        {
          metodo: "GET",
          caminho: /agendamentos$/,
          responder: () => ({
            status: 200,
            corpo: { dados: [compromisso(1, { tipo: "INSTALACAO", data: "2026-12-28", hora: "09:00" }), compromisso(2, { situacao: "CANCELADO" })] },
          }),
        },
      ],
    });
    render(<AgendamentosDoOrcamento orcamentoId={144} />);
    expect(await screen.findByText("Instalação: 28/12/2026, 09:00")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    const urls = (s.spy.mock.calls as unknown[][]).map((c) => String(c[0]));
    expect(urls.some((u) => u.includes("orcamentoId=144"))).toBe(true);
  });

  it("sem compromissos ou com falha não mostra nada", async () => {
    servidorFalso({ rotas: [] });
    const { container } = render(<AgendamentosDoOrcamento orcamentoId={144} />);
    await new Promise((r) => setTimeout(r, 50));
    expect(container).toBeEmptyDOMElement();
  });
});
