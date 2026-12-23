import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Agenda from "@/components/agenda/Agenda";
import * as sessao from "@/lib/auth/sessao";
import { servidorFalso } from "./orcamento/apoio";
import { compromisso, CLIENTES_AGENDA, paginaOrc, TRES } from "./agendaApoio";

beforeEach(() => vi.spyOn(sessao, "obterToken").mockReturnValue("jwt"));
afterEach(() => vi.restoreAllMocks());

const rotas = () => [
  { metodo: "GET", caminho: /agendamentos$/, responder: () => ({ status: 200, corpo: { dados: TRES } }) },
  { metodo: "GET", caminho: /orcamentos$/, responder: () => ({ status: 200, corpo: { dados: paginaOrc() } }) },
  { metodo: "POST", caminho: /agendamentos$/, responder: () => ({ status: 201, corpo: { dados: compromisso(31) } }) },
];

const MSG = "Sem conexão. Conecte-se para usar a agenda.";

describe("Agenda sem conexão (FR-010)", () => {
  it("sem conexão ao abrir avisa e não chama a API", async () => {
    const s = servidorFalso({ rotas: rotas(), clientes: CLIENTES_AGENDA });
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    render(<Agenda />);
    expect(await screen.findByText(MSG)).toBeInTheDocument();
    expect(s.pedidos).toHaveLength(0);
  });

  it("sem conexão ao salvar avisa, mantém o digitado e não chama a API", async () => {
    const s = servidorFalso({ rotas: rotas(), clientes: CLIENTES_AGENDA });
    render(<Agenda />);
    await userEvent.click(await screen.findByRole("button", { name: "+ Novo compromisso" }));
    await userEvent.selectOptions(await screen.findByLabelText("Cliente"), "Ana Paula Lima");
    await userEvent.type(screen.getByLabelText("Data"), "2099-12-24");
    await userEvent.type(screen.getByLabelText("Hora"), "14:00");
    await userEvent.type(screen.getByLabelText("Observação (opcional)"), "Levar trena");
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(screen.getByText(MSG)).toBeInTheDocument();
    expect(screen.getByLabelText("Hora")).toHaveValue("14:00");
    expect(screen.getByLabelText("Observação (opcional)")).toHaveValue("Levar trena");
    expect(s.pedidos.filter((p) => p.metodo === "POST")).toHaveLength(0);
  });

  it("falha de rede na chamada também avisa e mantém o digitado", async () => {
    servidorFalso({ rotas: rotas(), clientes: CLIENTES_AGENDA });
    render(<Agenda />);
    await userEvent.click(await screen.findByRole("button", { name: "+ Novo compromisso" }));
    await userEvent.selectOptions(await screen.findByLabelText("Cliente"), "Ana Paula Lima");
    await userEvent.type(screen.getByLabelText("Data"), "2099-12-24");
    await userEvent.type(screen.getByLabelText("Hora"), "14:00");
    (globalThis.fetch as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new TypeError("falhou"));
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(await screen.findByText(MSG)).toBeInTheDocument();
    expect(screen.getByLabelText("Hora")).toHaveValue("14:00");
  });
});
