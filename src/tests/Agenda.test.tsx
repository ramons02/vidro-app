import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Agenda from "@/components/agenda/Agenda";
import * as sessao from "@/lib/auth/sessao";
import { horaBr, quando, rotuloData } from "@/lib/agenda/rotulos";
import { servidorFalso } from "./orcamento/apoio";
import { compromisso, CLIENTES_AGENDA, TRES } from "./agendaApoio";

beforeEach(() => vi.spyOn(sessao, "obterToken").mockReturnValue("jwt"));
afterEach(() => vi.restoreAllMocks());

const rotas = (lista = TRES) => [
  {
    metodo: "GET",
    caminho: /agendamentos$/,
    responder: () => ({ status: 200, corpo: { dados: lista } }),
  },
];

describe("rótulos de data e hora (FR-007 e FR-012)", () => {
  it("troca a data por Hoje e Amanhã e formata dd/mm/aaaa e HH:mm", () => {
    expect(rotuloData({ data: "2026-12-23", rotuloDia: "HOJE" })).toBe("Hoje");
    expect(rotuloData({ data: "2026-12-24", rotuloDia: "AMANHA" })).toBe("Amanhã");
    expect(rotuloData({ data: "2026-12-25", rotuloDia: null })).toBe("25/12/2026");
    expect(horaBr("08:30:00")).toBe("08:30");
    expect(quando({ data: "2027-01-02", hora: "09:05", rotuloDia: null })).toBe("02/01/2027, 09:05");
  });
});

describe("Agenda (CA-1)", () => {
  it("lista os compromissos na ordem recebida, com tipo, cliente, endereço e rótulos", async () => {
    servidorFalso({ rotas: rotas(), clientes: CLIENTES_AGENDA });
    render(<Agenda />);
    const itens = await screen.findAllByRole("listitem");
    expect(itens).toHaveLength(3);
    expect(within(itens[0]).getByText("Hoje, 14:00")).toBeInTheDocument();
    expect(within(itens[0]).getByText("Medição")).toBeInTheDocument();
    expect(within(itens[0]).getByText(/Ana Paula Lima/)).toBeInTheDocument();
    expect(within(itens[0]).getByText(/Rua das Acácias, 120/)).toBeInTheDocument();
    expect(within(itens[1]).getByText("Amanhã, 08:30")).toBeInTheDocument();
    expect(within(itens[1]).getByText("Instalação")).toBeInTheDocument();
    expect(within(itens[2]).getByText("25/12/2026, 10:00")).toBeInTheDocument();
  });

  it("sem compromissos mostra a mensagem e mantém o botão de novo compromisso", async () => {
    servidorFalso({ rotas: rotas([]), clientes: CLIENTES_AGENDA });
    render(<Agenda />);
    expect(await screen.findByText("Nenhum compromisso marcado.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "+ Novo compromisso" })).toBeInTheDocument();
  });

  it("Mostrar cancelados pede os cancelados e os identifica riscados", async () => {
    const cancelado = compromisso(4, { situacao: "CANCELADO", data: "2026-12-26" });
    const s = servidorFalso({
      clientes: CLIENTES_AGENDA,
      rotas: [
        {
          metodo: "GET",
          caminho: /agendamentos$/,
          responder: () => ({ status: 200, corpo: { dados: [...TRES, cancelado] } }),
        },
      ],
    });
    render(<Agenda />);
    await screen.findAllByRole("listitem");
    expect(s.pedidos.some((p) => p.caminho === "/api/agendamentos")).toBe(true);
    await userEvent.click(screen.getByLabelText("Mostrar cancelados"));
    const chamadas = (s.spy.mock.calls as unknown[][]).map((c) => String(c[0]));
    expect(chamadas.some((u) => u.includes("incluirCancelados=true"))).toBe(true);
    const item = (await screen.findAllByRole("listitem")).find((li) => li.textContent?.includes("26/12/2026"))!;
    expect(within(item).getByText("Cancelado")).toBeInTheDocument();
    expect(item.querySelector(".cancelado")).not.toBeNull();
    expect(within(item).queryByRole("button", { name: "Editar" })).toBeNull();
    expect(within(item).queryByRole("button", { name: "Cancelar compromisso" })).toBeNull();
  });
});

describe("Editar e cancelar (CA-3)", () => {
  it("cancelar pede confirmação, chama a API e recarrega", async () => {
    let cancelou = false;
    const s = servidorFalso({
      clientes: CLIENTES_AGENDA,
      rotas: [
        { metodo: "GET", caminho: /agendamentos$/, responder: () => ({ status: 200, corpo: { dados: cancelou ? TRES.slice(1) : TRES } }) },
        {
          metodo: "POST",
          caminho: /agendamentos\/1\/cancelar$/,
          responder: () => {
            cancelou = true;
            return { status: 200, corpo: { mensagem: "Compromisso cancelado.", dados: { ...TRES[0], situacao: "CANCELADO" } } };
          },
        },
      ],
    });
    render(<Agenda />);
    const primeiro = (await screen.findAllByRole("listitem"))[0];
    await userEvent.click(within(primeiro).getByRole("button", { name: "Cancelar compromisso" }));
    expect(s.pedidos.filter((p) => p.metodo === "POST")).toHaveLength(0);
    const dialogo = screen.getByRole("alertdialog", { name: "Confirmar cancelamento" });
    await userEvent.click(within(dialogo).getByRole("button", { name: "Cancelar compromisso" }));
    expect(await screen.findByText("Compromisso cancelado.")).toBeInTheDocument();
    expect(s.pedidos.filter((p) => p.metodo === "POST")).toHaveLength(1);
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });

  it("manter o compromisso fecha a confirmação sem chamar a API", async () => {
    const s = servidorFalso({ rotas: rotas(), clientes: CLIENTES_AGENDA });
    render(<Agenda />);
    const primeiro = (await screen.findAllByRole("listitem"))[0];
    await userEvent.click(within(primeiro).getByRole("button", { name: "Cancelar compromisso" }));
    await userEvent.click(screen.getByRole("button", { name: "Manter" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(s.pedidos.filter((p) => p.metodo === "POST")).toHaveLength(0);
  });

  it("editar abre o formulário preenchido com o compromisso", async () => {
    servidorFalso({ rotas: rotas(), clientes: CLIENTES_AGENDA });
    render(<Agenda />);
    const primeiro = (await screen.findAllByRole("listitem"))[0];
    await userEvent.click(within(primeiro).getByRole("button", { name: "Editar" }));
    expect(screen.getByRole("form", { name: "Editar compromisso" })).toBeInTheDocument();
    expect(screen.getByLabelText("Hora")).toHaveValue("14:00");
  });
});
