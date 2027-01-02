import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AppShell from "@/components/AppShell";
import * as sessao from "@/lib/auth/sessao";
import { gravarCopiaClientes, lerCopiaClientes } from "@/lib/offline/clientes";
import { lerItem } from "@/lib/offline/db";
import { listarFila } from "@/lib/offline/fila";
import { gravarRascunho, lerRascunhos, novoRascunho } from "@/lib/orcamentos/local";
import { servidorSincronizacao } from "./apoioSincronizacao";

vi.mock("next/navigation", () => ({ usePathname: () => "/sistema" }));
vi.mock("next/link", () => ({ default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => <a href={href} {...r}>{children}</a> }));

beforeEach(() => {
  vi.restoreAllMocks();
  sessao.reiniciarParaTeste();
  sessao.iniciarSessao({ tokenAcesso: "t", expiraEm: new Date(Date.now() + 900000).toISOString(), senhaProvisoria: false, usuario: { id: 1, nome: "Ana Souza", email: "ana@exemplo.com.br", perfil: "ADMIN" } });
  vi.spyOn(sessao, "sair").mockResolvedValue({ adiada: false });
});

function pendente() {
  gravarRascunho(novoRascunho({ clienteId: 12, clienteNome: "Maria", descricao: "Obra", percentualInstalacao: "15", validadeDias: "15", item: { materialId: 2, larguraCm: "120,0", alturaCm: "190,0", quantidade: "1", produto: undefined } }));
}

async function abrirMenu(u: ReturnType<typeof userEvent.setup>) {
  await u.click(screen.getByRole("button", { name: "Conta" }));
}

describe("sair com a base local", () => {
  it("com pendências e sem conexão pede confirmação e só sai depois dela", async () => {
    const u = userEvent.setup();
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    pendente();
    render(<AppShell>{null}</AppShell>);
    await abrirMenu(u);
    await u.click(screen.getByRole("button", { name: "Sair" }));
    expect(screen.getByText(/Há 1 rascunho ainda não sincronizado/)).toBeInTheDocument();
    expect(sessao.sair).not.toHaveBeenCalled();
    await u.click(screen.getByRole("button", { name: "Sair mesmo assim" }));
    await waitFor(() => expect(sessao.sair).toHaveBeenCalledTimes(1));
  });

  it("com conexão tenta sincronizar antes e sai direto se tudo foi enviado", async () => {
    const u = userEvent.setup();
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
    pendente();
    servidorSincronizacao();
    render(<AppShell>{null}</AppShell>);
    await abrirMenu(u);
    await u.click(screen.getByRole("button", { name: "Sair" }));
    await waitFor(() => expect(sessao.sair).toHaveBeenCalledTimes(1));
    expect(listarFila()).toHaveLength(0);
  });

  it("com a fila vazia sai sem pedir confirmação", async () => {
    const u = userEvent.setup();
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    render(<AppShell>{null}</AppShell>);
    await abrirMenu(u);
    await u.click(screen.getByRole("button", { name: "Sair" }));
    await waitFor(() => expect(sessao.sair).toHaveBeenCalledTimes(1));
  });
});

describe("limpeza ao sair (FR-017)", () => {
  it("sair esvazia a base local: clientes, rascunhos e fila", async () => {
    vi.restoreAllMocks();
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Failed to fetch"));
    gravarCopiaClientes([{ id: 1, nome: "Maria", telefone: null, email: null, endereco: null, cidade: null, ativo: true, idLocal: null }]);
    pendente();
    expect(lerRascunhos()).toHaveLength(1);
    await act(async () => {
      await sessao.sair();
    });
    expect(lerCopiaClientes()).toBeNull();
    expect(lerRascunhos()).toHaveLength(0);
    expect(listarFila()).toHaveLength(0);
    expect(lerItem("meta", "ultimaSincronizacao")).toBeNull();
    expect(window.localStorage.getItem("av_perfil")).toBeNull();
    expect(sessao.rascunhosPendentes()).toBe(0);
  });
});
