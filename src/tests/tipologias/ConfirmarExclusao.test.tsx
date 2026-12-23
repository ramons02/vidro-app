import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Biblioteca from "@/components/tipologias/Biblioteca";
import * as sessao from "@/lib/auth/sessao";
import { lerTipologiasLocais } from "@/lib/tipologias/cache";
import { AMOSTRA, tip } from "./apoio";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

const lista = [tip(20, "Veneziana", { propria: true }), ...AMOSTRA];

function servidor(excluir: Response) {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
    if (init?.method === "DELETE") return excluir;
    const dados = String(url).includes("tipologias") ? lista : [];
    return new Response(JSON.stringify({ sucesso: true, mensagem: "ok", dados }), { status: 200 });
  });
}

beforeEach(() => vi.spyOn(sessao, "obterToken").mockReturnValue("jwt"));
afterEach(() => vi.restoreAllMocks());

describe("exclusão de tipologia própria", () => {
  it("só as próprias têm o botão Excluir", async () => {
    servidor(new Response("{}", { status: 200 }));
    render(<Biblioteca />);
    await screen.findAllByRole("article");
    expect(screen.getAllByRole("button", { name: /^Excluir / })).toHaveLength(1);
    expect(within(screen.getByRole("article", { name: "Veneziana" })).getByRole("button", { name: "Excluir Veneziana" })).toBeInTheDocument();
    expect(within(screen.getByRole("article", { name: "Box frontal" })).queryByRole("button", { name: /Excluir/ })).toBeNull();
  });

  it("pede confirmação com o texto da spec e cancelar não exclui", async () => {
    const f = servidor(new Response("{}", { status: 200 }));
    render(<Biblioteca />);
    await screen.findAllByRole("article");
    await userEvent.click(screen.getByRole("button", { name: "Excluir Veneziana" }));
    expect(screen.getByText("Esta tipologia sairá da biblioteca. Orçamentos já feitos não mudam.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(f.mock.calls.some(([, i]) => i?.method === "DELETE")).toBe(false);
  });

  it("confirmar exclui, tira o cartão e atualiza a cópia local", async () => {
    const f = servidor(new Response(JSON.stringify({ sucesso: true, mensagem: "Tipologia excluída.", dados: null }), { status: 200 }));
    render(<Biblioteca />);
    await screen.findAllByRole("article");
    await userEvent.click(screen.getByRole("button", { name: "Excluir Veneziana" }));
    await userEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Excluir" }));
    await vi.waitFor(() => expect(screen.queryByRole("article", { name: "Veneziana" })).toBeNull());
    const del = f.mock.calls.find(([, i]) => i?.method === "DELETE");
    expect(del?.[0]).toBe("/api/tipologias/20");
    expect(lerTipologiasLocais()?.some((t) => t.id === 20)).toBe(false);
  });

  it("sem conexão avisa e não exclui", async () => {
    servidor(new Response("{}", { status: 200 }));
    render(<Biblioteca />);
    await screen.findAllByRole("article");
    await userEvent.click(screen.getByRole("button", { name: "Excluir Veneziana" }));
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    await userEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Excluir" }));
    expect(await screen.findByText("Sem conexão. Conecte-se para salvar a tipologia.")).toBeInTheDocument();
    expect(screen.getByRole("article", { name: "Veneziana" })).toBeInTheDocument();
  });
});
