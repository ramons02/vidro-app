import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ClienteForm from "@/components/ClienteForm";
import Clientes from "@/components/Clientes";
import * as sessao from "@/lib/auth/sessao";
import * as api from "@/lib/clientes/api";
import { cadastrarClienteOffline, confirmarClienteCriado, lerCopiaClientes, gravarCopiaClientes } from "@/lib/offline/clientes";
import { listarFila } from "@/lib/offline/fila";

function cli(p: Partial<api.Cliente>): api.Cliente {
  return { id: 1, nome: "Maria Exemplo", telefone: "31988221010", email: "maria@exemplo.com.br", endereco: "Rua Exemplo, 100", cidade: "Belo Horizonte", ativo: true, idLocal: null, ...p };
}

beforeEach(() => {
  vi.restoreAllMocks();
  sessao.reiniciarParaTeste();
  vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
});

describe("consulta de clientes offline", () => {
  it("mostra a lista e os dados guardados no aparelho, sem chamar a API (CA-2)", async () => {
    gravarCopiaClientes([cli({ id: 1 }), cli({ id: 2, nome: "João Batista", cidade: "Contagem" })]);
    const listar = vi.spyOn(api, "listarClientes");
    render(<Clientes />);
    expect(await screen.findByText("João Batista")).toBeInTheDocument();
    expect(screen.getByText("Maria Exemplo")).toBeInTheDocument();
    expect(listar).not.toHaveBeenCalled();
    expect(screen.getByText("Sem conexão. Conecte-se para alterar este cliente.")).toBeInTheDocument();
  });

  it("guarda só nome, telefone, endereço e cidade: nunca o e-mail (FR-018)", () => {
    gravarCopiaClientes([cli({ id: 1 })]);
    const c = lerCopiaClientes()!.clientes[0];
    expect(c.email).toBeNull();
    expect(JSON.stringify(lerCopiaClientes())).not.toContain("maria@exemplo.com.br");
  });

  it("sem cópia guardada avisa que precisa de conexão", async () => {
    render(<Clientes />);
    expect(await screen.findByText("Sem conexão. Conecte-se para ver os clientes.")).toBeInTheDocument();
  });

  it("cadastro offline: cliente aparece na lista com Aguardando sincronização e entra na fila (FR-026)", async () => {
    const u = userEvent.setup();
    gravarCopiaClientes([cli({ id: 1 })]);
    render(<Clientes />);
    await screen.findByText("Maria Exemplo");
    await u.click(screen.getByRole("button", { name: "+ Novo cliente" }));
    await u.type(screen.getByLabelText("Nome"), "Cliente Novo");
    await u.type(screen.getByLabelText("Telefone"), "31977776666");
    await u.click(screen.getByRole("button", { name: "Salvar" }));
    const linha = (await screen.findByText("Cliente Novo")).closest("li") as HTMLElement;
    expect(within(linha).getByText("Aguardando sincronização")).toBeInTheDocument();
    const fila = listarFila();
    expect(fila).toHaveLength(1);
    expect(fila[0]).toMatchObject({ tipo: "CRIAR_CLIENTE" });
    expect(fila[0].dados).toMatchObject({ nome: "Cliente Novo", telefone: "(31) 97777-6666", idLocal: fila[0].idLocal });
  });

  it("o formulário offline mantém o que foi preenchido em caso de erro de validação", async () => {
    const u = userEvent.setup();
    render(<ClienteForm onSalvo={() => {}} onCancelar={() => {}} />);
    await u.type(screen.getByLabelText("Telefone"), "123");
    await u.click(screen.getByRole("button", { name: "Salvar" }));
    expect(screen.getByLabelText("Telefone")).toHaveValue("(12) 3");
    expect(listarFila()).toHaveLength(0);
  });

  it("editar, desativar e remover continuam exigindo conexão (FR-005)", async () => {
    const u = userEvent.setup();
    gravarCopiaClientes([cli({ id: 1 })]);
    render(<Clientes />);
    await u.click(await screen.findByRole("button", { name: "Abrir Maria Exemplo" }));
    await u.click(screen.getByRole("button", { name: "Desativar" }));
    expect(screen.getAllByText("Sem conexão. Conecte-se para alterar este cliente.").length).toBeGreaterThan(0);
  });

  it("cliente pendente não oferece editar, desativar nem remover", async () => {
    const u = userEvent.setup();
    const novo = cadastrarClienteOffline({ nome: "Pendente", telefone: "", email: "", endereco: "", cidade: "", documento: "", numero: "", bairro: "", uf: "", cep: "" });
    render(<Clientes />);
    await u.click(await screen.findByRole("button", { name: "Abrir Pendente" }));
    expect(screen.queryByRole("button", { name: "Desativar" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Remover" })).toBeNull();
    expect(novo.id).toBeLessThan(0);
  });

  it("depois de criado no servidor, o pendente vira o cliente oficial", () => {
    const novo = cadastrarClienteOffline({ nome: "Pendente", telefone: "", email: "", endereco: "", cidade: "", documento: "", numero: "", bairro: "", uf: "", cep: "" });
    const antigo = confirmarClienteCriado(novo.idLocal!, 77);
    expect(antigo).toBe(novo.id);
    const c = lerCopiaClientes()!.clientes[0];
    expect(c).toMatchObject({ id: 77, nome: "Pendente" });
    expect(c.pendente).toBeUndefined();
  });
});

describe("cliente pendente no orçamento", () => {
  it("aparece no catálogo offline e o rascunho guarda o clienteIdLocal (FR-026)", async () => {
    const { carregarCatalogo } = await import("@/lib/orcamentos/catalogo");
    const { gravarItem } = await import("@/lib/offline/db");
    gravarItem("materiais", "lista", { materiais: [], atualizadoEm: "2026-12-23T10:00:00.000Z" });
    const novo = cadastrarClienteOffline({ nome: "Pendente", telefone: "", email: "", endereco: "", cidade: "", documento: "", numero: "", bairro: "", uf: "", cep: "" });
    const r = await carregarCatalogo();
    if (r.estado !== "ok") throw new Error("sessão");
    expect(r.catalogo.clientes.find((c) => c.id === novo.id)).toMatchObject({ pendente: true, idLocal: novo.idLocal });
    const { novoRascunho } = await import("@/lib/orcamentos/local");
    const rascunho = novoRascunho({
      clienteId: novo.id,
      clienteIdLocal: novo.idLocal!,
      clienteNome: "Pendente",
      descricao: "Obra",
      percentualInstalacao: "15",
      validadeDias: "15",
      item: { materialId: 1, larguraCm: "100,0", alturaCm: "100,0", quantidade: "1" },
    });
    expect(rascunho).toMatchObject({ clienteId: novo.id, clienteIdLocal: novo.idLocal });
  });
});
