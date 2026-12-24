import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ClienteDetalhe, { SEGUNDOS_DOCUMENTO_VISIVEL } from "@/components/ClienteDetalhe";
import Clientes from "@/components/Clientes";
import * as sessao from "@/lib/auth/sessao";
import * as api from "@/lib/clientes/api";
import { gravarCopiaClientes, lerCopiaClientes } from "@/lib/offline/clientes";
import { aguardarGravacoes, prepararBaseLocal } from "@/lib/offline/db";
import { despejarBanco } from "./apoioBanco";

vi.mock("next/link", () => ({ default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => <a href={href} {...r}>{children}</a> }));

const DOC = "12345678909";
const MASCARADO = "***.***.789-09";

function envelope(dados: unknown, mensagem = "ok") {
  return new Response(JSON.stringify({ sucesso: true, mensagem, dados }), { status: 200, headers: { "Content-Type": "application/json" } });
}

const maria: api.Cliente = {
  id: 5,
  nome: "Maria Exemplo",
  telefoneMascarado: "(31) *****-1010",
  emailMascarado: "m****@exemplo.com.br",
  cidade: "Belo Horizonte",
  tipoDocumento: "CPF",
  ativo: true,
};
const completo: api.ClienteCompleto = { ...maria, telefone: "31988221010", email: "maria@exemplo.com.br", endereco: "Rua A", documentoMascarado: MASCARADO, numero: "1", bairro: "Centro", uf: "MG", cep: "30110000" };

let chamadas: { url: string; init?: RequestInit }[];
function servidor(rotas: (url: string, init?: RequestInit) => unknown) {
  chamadas = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
    chamadas.push({ url: String(url), init });
    return envelope(rotas(String(url), init));
  });
}

beforeEach(async () => {
  vi.restoreAllMocks();
  globalThis.indexedDB = new IDBFactory();
  await prepararBaseLocal();
  sessao.reiniciarParaTeste();
  vi.spyOn(sessao, "obterToken").mockReturnValue("jwt");
  vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(true);
});
afterEach(() => vi.useRealTimers());

describe("busca por POST (FR-006)", () => {
  it("o termo vai no corpo, nunca na URL, e a resposta não é guardada em cache", async () => {
    servidor(() => []);
    await api.buscarClientes("maria 3198", true);
    expect(chamadas).toHaveLength(1);
    const { url, init } = chamadas[0];
    expect(url).toBe("/api/clientes/busca");
    expect(url).not.toContain("maria");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual({ termo: "maria 3198", incluirDesativados: true });
    expect(init?.cache).toBe("no-store");
  });

  it("digitar na tela busca no servidor por POST e mostra o resultado mascarado", async () => {
    const u = userEvent.setup();
    servidor((url, init) => {
      if (url.endsWith("/busca")) return [maria];
      if (url.startsWith("/api/clientes?")) return [{ ...maria, id: 9, nome: "Outro Cliente" }];
      return null;
      void init;
    });
    render(<Clientes />);
    await screen.findByText("Outro Cliente");
    await u.type(screen.getByRole("searchbox"), "31988221010");
    await screen.findByText("Maria Exemplo");
    expect(screen.queryByText("Outro Cliente")).not.toBeInTheDocument();
    const posts = chamadas.filter((c) => c.init?.method === "POST");
    expect(posts.length).toBeGreaterThan(0);
    expect(JSON.parse(String(posts.at(-1)?.init?.body)).termo).toBe("31988221010");
    // Nenhuma chamada leva o termo na URL, nem pela rota antiga (410).
    expect(chamadas.every((c) => !c.url.includes("busca=") && !c.url.includes("31988221010"))).toBe(true);
    expect(screen.getByText(/\(31\) \*\*\*\*\*-1010/)).toBeInTheDocument();
    expect(document.body.textContent).not.toContain("31988221010".slice(2, 7) + "-");
  });

  it("sem conexão busca só no nome guardado e não chama a rede", async () => {
    const u = userEvent.setup();
    servidor(() => [maria]);
    render(<Clientes />);
    await screen.findByText("Maria Exemplo");
    chamadas.length = 0;
    vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    await u.type(screen.getByRole("searchbox"), "maria");
    expect(screen.getByText("Maria Exemplo")).toBeInTheDocument();
    expect(chamadas.filter((c) => c.init?.method === "POST")).toHaveLength(0);
  });
});

describe("documento: mascarado e revelado por chamada própria (FR-007)", () => {
  function montar() {
    return render(<ClienteDetalhe cliente={maria} onEditar={() => {}} onFechar={() => {}} onMudou={() => {}} onRemovido={() => {}} />);
  }
  function rotas(url: string) {
    if (url.endsWith("/documento")) return { documento: DOC };
    if (url.endsWith("/historico")) return [];
    return completo;
  }

  it("mostra o documento mascarado e só abre o completo em 'Mostrar', sem guardar em lugar nenhum", async () => {
    const u = userEvent.setup();
    servidor(rotas);
    gravarCopiaClientes([maria]);
    montar();
    expect(await screen.findByText(new RegExp("\\*\\*\\*\\.\\*\\*\\*\\.789-09"))).toBeInTheDocument();
    expect(document.body.textContent).not.toContain("123.456.789-09");
    expect(chamadas.some((c) => c.url.endsWith("/documento"))).toBe(false);
    await u.click(screen.getByRole("button", { name: "Mostrar" }));
    expect(await screen.findByText(/123\.456\.789-09/)).toBeInTheDocument();
    const c = chamadas.find((x) => x.url === "/api/clientes/5/documento")!;
    expect(c.init?.cache).toBe("no-store");
    expect(c.init?.method ?? "GET").toBe("GET");
    // Não vai para a base local, nem em memória nem no IndexedDB.
    await aguardarGravacoes();
    expect(JSON.stringify(lerCopiaClientes())).not.toContain(DOC);
    expect(await despejarBanco("vidro-offline")).not.toContain(DOC);
    expect(JSON.stringify({ ...window.localStorage })).not.toContain(DOC);
    await u.click(screen.getByRole("button", { name: "Ocultar" }));
    expect(document.body.textContent).not.toContain("123.456.789-09");
  });

  it("volta a ocultar sozinho depois de 30 segundos", async () => {
    servidor(rotas);
    montar();
    const botao = await screen.findByRole("button", { name: "Mostrar" });
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await act(async () => botao.click());
    await screen.findByText(/123\.456\.789-09/);
    await act(async () => {
      vi.advanceTimersByTime(SEGUNDOS_DOCUMENTO_VISIVEL * 1000 + 100);
    });
    await waitFor(() => expect(document.body.textContent).not.toContain("123.456.789-09"));
    expect(screen.getByRole("button", { name: "Mostrar" })).toBeInTheDocument();
  });

  it("sem conexão não abre o documento e avisa", async () => {
    const u = userEvent.setup();
    servidor(rotas);
    montar();
    const botao = await screen.findByRole("button", { name: "Mostrar" });
    vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    await u.click(botao);
    expect(await screen.findByText(api.MSG_CLIENTES.semConexao, { selector: "span" })).toBeInTheDocument();
  });

  it("o detalhe mostra o telefone completo e o WhatsApp, que não aparecem na lista", async () => {
    servidor(rotas);
    montar();
    expect(await screen.findByText(/\(31\) 98822-1010/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Chamar Maria Exemplo no WhatsApp" })).toHaveAttribute("href", "https://wa.me/5531988221010");
  });
});

describe("aviso de correção (FR-019)", () => {
  it("depois de editar um cliente com documentos emitidos, avisa a quantidade e oferece emitir novo", async () => {
    const u = userEvent.setup();
    servidor((url, init) => {
      if (init?.method === "PUT") return { ...maria, documentosJaEmitidos: 3 };
      if (url.endsWith("/documento")) return { documento: DOC };
      if (url.endsWith("/historico")) return [];
      if (url.startsWith("/api/clientes?")) return [maria];
      return completo;
    });
    render(<Clientes />);
    await u.click(await screen.findByRole("button", { name: "Abrir Maria Exemplo" }));
    await u.click(await screen.findByRole("button", { name: "Editar" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Salvar" })).toBeEnabled());
    await u.click(screen.getByRole("button", { name: "Salvar" }));
    const aviso = await screen.findByRole("status", { name: "Aviso de correção" });
    expect(aviso).toHaveTextContent("Há 3 documentos já emitidos");
    expect(screen.getByRole("link", { name: "Emitir novo documento" })).toHaveAttribute("href", "/sistema/documentos");
  });

  it("sem documentos emitidos não mostra o aviso", async () => {
    const u = userEvent.setup();
    servidor((url, init) => {
      if (init?.method === "PUT") return { ...maria, documentosJaEmitidos: 0 };
      if (url.endsWith("/documento")) return { documento: DOC };
      if (url.endsWith("/historico")) return [];
      if (url.startsWith("/api/clientes?")) return [maria];
      return completo;
    });
    render(<Clientes />);
    await u.click(await screen.findByRole("button", { name: "Abrir Maria Exemplo" }));
    await u.click(await screen.findByRole("button", { name: "Editar" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Salvar" })).toBeEnabled());
    await u.click(screen.getByRole("button", { name: "Salvar" }));
    await screen.findByRole("button", { name: "Editar" });
    expect(screen.queryByRole("status", { name: "Aviso de correção" })).not.toBeInTheDocument();
  });
});
