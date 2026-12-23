import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AgendamentoForm, { validarAgendamento } from "@/components/agenda/AgendamentoForm";
import * as sessao from "@/lib/auth/sessao";
import { servidorFalso } from "./orcamento/apoio";
import { compromisso, CLIENTES_AGENDA, ORCAMENTOS_AGENDA, paginaOrc } from "./agendaApoio";

beforeEach(() => vi.spyOn(sessao, "obterToken").mockReturnValue("jwt"));
afterEach(() => vi.restoreAllMocks());

const HOJE = "2026-12-23";
const base = { tipo: "MEDICAO" as const, cliente: "5", data: "2026-12-30", hora: "14:00", endereco: "Rua A, 1", observacao: "", orcamento: "" };

describe("validação do formulário (FR-002 e FR-003)", () => {
  it("aceita o preenchimento completo e a data de hoje", () => {
    expect(validarAgendamento(base, HOJE, null)).toEqual({});
    expect(validarAgendamento({ ...base, data: HOJE }, HOJE, null)).toEqual({});
  });

  it("exige tipo, cliente, data, hora e endereço", () => {
    const e = validarAgendamento({ ...base, tipo: "", cliente: "", data: "", hora: "", endereco: "  " }, HOJE, null);
    expect(e).toEqual({
      tipo: "Informe o tipo do compromisso.",
      clienteId: "Informe o cliente.",
      data: "Informe a data.",
      hora: "Informe uma hora válida.",
      endereco: "Informe o endereço.",
    });
  });

  it("recusa data anterior a hoje, hora inválida e textos longos", () => {
    expect(validarAgendamento({ ...base, data: "2026-12-22" }, HOJE, null).data).toBe("A data não pode ser anterior a hoje.");
    expect(validarAgendamento({ ...base, hora: "24:00" }, HOJE, null).hora).toBe("Informe uma hora válida.");
    expect(validarAgendamento({ ...base, hora: "9:5" }, HOJE, null).hora).toBe("Informe uma hora válida.");
    expect(validarAgendamento({ ...base, endereco: "x".repeat(201) }, HOJE, null).endereco).toBe("O endereço deve ter até 200 caracteres.");
    expect(validarAgendamento({ ...base, observacao: "x".repeat(201) }, HOJE, null).observacao).toBe("A observação deve ter até 200 caracteres.");
  });

  it("na edição, manter a data de um compromisso que já passou é permitido", () => {
    expect(validarAgendamento({ ...base, data: "2026-12-10" }, HOJE, "2026-12-10")).toEqual({});
    expect(validarAgendamento({ ...base, data: "2026-12-11" }, HOJE, "2026-12-10").data).toBe("A data não pode ser anterior a hoje.");
  });
});

function rotas(extra: { post?: () => { status: number; corpo: unknown } } = {}) {
  return [
    { metodo: "GET", caminho: /orcamentos$/, responder: () => ({ status: 200, corpo: { dados: paginaOrc() } }) },
    {
      metodo: "POST",
      caminho: /agendamentos$/,
      responder: extra.post ?? (() => ({ status: 201, corpo: { mensagem: "Compromisso marcado.", dados: compromisso(31) } })),
    },
  ];
}

async function escolherCliente(nome: string) {
  await userEvent.selectOptions(await screen.findByLabelText("Cliente"), nome);
}

describe("AgendamentoForm (CA-2)", () => {
  it("ao escolher o cliente preenche o endereço do cadastro (endereço e cidade) e permite alterar", async () => {
    servidorFalso({ rotas: rotas(), clientes: CLIENTES_AGENDA });
    render(<AgendamentoForm onSalvo={vi.fn()} onCancelar={vi.fn()} />);
    await escolherCliente("Ana Paula Lima");
    expect(screen.getByLabelText("Endereço")).toHaveValue("Rua das Acácias, 120, Belo Horizonte");
    await userEvent.clear(screen.getByLabelText("Endereço"));
    await userEvent.type(screen.getByLabelText("Endereço"), "Outro lugar, 9");
    expect(screen.getByLabelText("Endereço")).toHaveValue("Outro lugar, 9");
  });

  it("cliente sem endereço deixa o campo em branco e obrigatório", async () => {
    servidorFalso({ rotas: rotas(), clientes: CLIENTES_AGENDA });
    render(<AgendamentoForm onSalvo={vi.fn()} onCancelar={vi.fn()} />);
    await escolherCliente("Carlos Lima");
    expect(screen.getByLabelText("Endereço")).toHaveValue("");
  });

  it("não oferece cliente desativado na criação", async () => {
    servidorFalso({ rotas: rotas(), clientes: CLIENTES_AGENDA });
    render(<AgendamentoForm onSalvo={vi.fn()} onCancelar={vi.fn()} />);
    await screen.findByRole("option", { name: "Ana Paula Lima" });
    expect(screen.queryByRole("option", { name: "Antiga Ltda" })).toBeNull();
  });

  it("a busca de cliente filtra as opções sem acento nem caixa", async () => {
    servidorFalso({ rotas: rotas(), clientes: CLIENTES_AGENDA });
    render(<AgendamentoForm onSalvo={vi.fn()} onCancelar={vi.fn()} />);
    await screen.findByRole("option", { name: "Carlos Lima" });
    await userEvent.type(screen.getByLabelText("Buscar cliente"), "CARLOS");
    expect(screen.queryByRole("option", { name: "Ana Paula Lima" })).toBeNull();
    expect(screen.getByRole("option", { name: "Carlos Lima" })).toBeInTheDocument();
  });

  it("campos em branco: não envia e mostra a mensagem de cada campo", async () => {
    const s = servidorFalso({ rotas: rotas(), clientes: CLIENTES_AGENDA });
    render(<AgendamentoForm onSalvo={vi.fn()} onCancelar={vi.fn()} />);
    await screen.findByRole("option", { name: "Ana Paula Lima" });
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(screen.getByText("Informe o cliente.")).toBeInTheDocument();
    expect(screen.getByText("Informe a data.")).toBeInTheDocument();
    expect(screen.getByText("Informe uma hora válida.")).toBeInTheDocument();
    expect(screen.getByText("Informe o endereço.")).toBeInTheDocument();
    expect(s.pedidos.filter((p) => p.metodo === "POST")).toHaveLength(0);
  });

  it("data passada não envia", async () => {
    const s = servidorFalso({ rotas: rotas(), clientes: CLIENTES_AGENDA });
    render(<AgendamentoForm onSalvo={vi.fn()} onCancelar={vi.fn()} hoje={HOJE} />);
    await escolherCliente("Ana Paula Lima");
    await userEvent.type(screen.getByLabelText("Data"), "2026-12-22");
    await userEvent.type(screen.getByLabelText("Hora"), "14:00");
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(screen.getByText("A data não pode ser anterior a hoje.")).toBeInTheDocument();
    expect(s.pedidos.filter((p) => p.metodo === "POST")).toHaveLength(0);
  });

  it("salva com o corpo da API, orçamento ligado, e entrega o aviso de conflito", async () => {
    const onSalvo = vi.fn();
    const s = servidorFalso({
      clientes: CLIENTES_AGENDA,
      rotas: rotas({
        post: () => ({
          status: 201,
          corpo: { mensagem: "Compromisso marcado.", dados: compromisso(31, { avisos: ["Já existe compromisso neste horário."] }) },
        }),
      }),
    });
    render(<AgendamentoForm onSalvo={onSalvo} onCancelar={vi.fn()} hoje={HOJE} />);
    await escolherCliente("Ana Paula Lima");
    await userEvent.type(screen.getByLabelText("Data"), "2026-12-24");
    await userEvent.type(screen.getByLabelText("Hora"), "14:00");
    await screen.findByRole("option", { name: /#0144/ });
    await userEvent.selectOptions(screen.getByLabelText("Orçamento (opcional)"), "144");
    await userEvent.type(screen.getByLabelText("Observação (opcional)"), "Levar trena");
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(onSalvo).toHaveBeenCalled());
    const post = s.pedidos.find((p) => p.metodo === "POST")!;
    expect(post.corpo).toEqual({
      tipo: "MEDICAO",
      clienteId: 5,
      orcamentoId: 144,
      data: "2026-12-24",
      hora: "14:00",
      endereco: "Rua das Acácias, 120, Belo Horizonte",
      observacao: "Levar trena",
    });
    expect(onSalvo.mock.calls[0][1]).toBe("Compromisso marcado.");
    expect(onSalvo.mock.calls[0][2]).toEqual(["Já existe compromisso neste horário."]);
  });

  it("só oferece orçamentos do cliente e, na instalação, só os aprovados", async () => {
    servidorFalso({ rotas: rotas(), clientes: CLIENTES_AGENDA });
    render(<AgendamentoForm onSalvo={vi.fn()} onCancelar={vi.fn()} />);
    await escolherCliente("Ana Paula Lima");
    expect(await screen.findByRole("option", { name: /#0150/ })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /#0144/ })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /#0160/ })).toBeNull();
    await userEvent.selectOptions(screen.getByLabelText("Tipo"), "INSTALACAO");
    expect(screen.queryByRole("option", { name: /#0150/ })).toBeNull();
    expect(screen.getByRole("option", { name: /#0144/ })).toBeInTheDocument();
    expect(ORCAMENTOS_AGENDA).toHaveLength(3);
  });

  it("botão desabilitado durante o envio: duplo toque cria um só compromisso", async () => {
    let liberar: () => void = () => {};
    const espera = new Promise<void>((r) => (liberar = r));
    const s = servidorFalso({
      clientes: CLIENTES_AGENDA,
      rotas: rotas({ post: () => ({ status: 201, corpo: { mensagem: "Compromisso marcado.", dados: compromisso(31) } }) }),
    });
    const original = s.spy.getMockImplementation()!;
    s.spy.mockImplementation(async (entrada, init) => {
      if ((init?.method ?? "GET") === "POST") await espera;
      return original(entrada, init);
    });
    render(<AgendamentoForm onSalvo={vi.fn()} onCancelar={vi.fn()} hoje={HOJE} />);
    await escolherCliente("Ana Paula Lima");
    await userEvent.type(screen.getByLabelText("Data"), "2026-12-24");
    await userEvent.type(screen.getByLabelText("Hora"), "14:00");
    const salvar = screen.getByRole("button", { name: "Salvar" });
    await userEvent.dblClick(salvar);
    expect(await screen.findByRole("button", { name: "Salvando…" })).toBeDisabled();
    liberar();
    await waitFor(() => expect(s.pedidos.filter((p) => p.metodo === "POST")).toHaveLength(1));
  });

  it("recusa da API aparece no formulário com o texto exato e mantém o digitado", async () => {
    servidorFalso({
      clientes: CLIENTES_AGENDA,
      rotas: rotas({ post: () => ({ status: 422, corpo: { mensagem: "O orçamento não é deste cliente." } }) }),
    });
    render(<AgendamentoForm onSalvo={vi.fn()} onCancelar={vi.fn()} hoje={HOJE} />);
    await escolherCliente("Ana Paula Lima");
    await userEvent.type(screen.getByLabelText("Data"), "2026-12-24");
    await userEvent.type(screen.getByLabelText("Hora"), "14:00");
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(await screen.findByText("O orçamento não é deste cliente.")).toBeInTheDocument();
    expect(screen.getByLabelText("Hora")).toHaveValue("14:00");
  });

  it("edição envia PUT e mantém o cliente desativado já ligado ao compromisso", async () => {
    const s = servidorFalso({
      clientes: CLIENTES_AGENDA,
      rotas: [
        { metodo: "GET", caminho: /orcamentos$/, responder: () => ({ status: 200, corpo: { dados: paginaOrc([]) } }) },
        { metodo: "PUT", caminho: /agendamentos\/9$/, responder: () => ({ status: 200, corpo: { mensagem: "Compromisso atualizado.", dados: compromisso(9) } }) },
      ],
    });
    const onSalvo = vi.fn();
    const antigo = compromisso(9, { cliente: { id: 9, nome: "Antiga Ltda" }, data: "2026-12-10", hora: "09:00", endereco: "Rua Velha, 1" });
    render(<AgendamentoForm agendamento={antigo} onSalvo={onSalvo} onCancelar={vi.fn()} hoje={HOJE} />);
    await screen.findByRole("option", { name: "Carlos Lima" });
    expect(screen.getByRole("option", { name: "Antiga Ltda" })).toBeInTheDocument();
    expect(screen.getByLabelText("Cliente")).toHaveValue("9");
    const hora = screen.getByLabelText("Hora");
    await userEvent.clear(hora);
    await userEvent.type(hora, "10:30");
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(onSalvo).toHaveBeenCalled());
    const put = s.pedidos.find((p) => p.metodo === "PUT")!;
    expect(put.corpo).toMatchObject({ clienteId: 9, data: "2026-12-10", hora: "10:30" });
  });
});
