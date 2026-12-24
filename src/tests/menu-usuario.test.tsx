import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AppShell from "@/components/AppShell";
import * as sessao from "@/lib/auth/sessao";

vi.mock("next/navigation", () => ({ usePathname: () => "/sistema" }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...resto }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...resto}>
      {children}
    </a>
  ),
}));

beforeEach(() => {
  sessao.reiniciarParaTeste();
  sessao.iniciarSessao({
    tokenAcesso: "t",
    expiraEm: new Date(Date.now() + 900000).toISOString(),
    senhaProvisoria: false,
    usuario: { id: 1, nome: "Ana Souza", email: "ana@exemplo.com.br", perfil: "ADMIN" },
  });
});

function montar() {
  render(
    <AppShell>
      <p>conteudo</p>
      <button>outro botao</button>
    </AppShell>,
  );
  return screen.getByRole("button", { name: "Conta" });
}

describe("Menu do usuário (avatar)", () => {
  it("abre e fecha ao clicar no avatar", async () => {
    const u = userEvent.setup();
    const ava = montar();
    expect(ava).toHaveAttribute("aria-expanded", "false");
    await u.click(ava);
    expect(screen.getByRole("menu")).toBeInTheDocument();
    expect(ava).toHaveAttribute("aria-expanded", "true");
    await u.click(ava);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(ava).toHaveAttribute("aria-expanded", "false");
  });

  it("fecha ao clicar fora do painel", async () => {
    const u = userEvent.setup();
    const ava = montar();
    await u.click(ava);
    await u.click(screen.getByText("conteudo"));
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(ava).toHaveAttribute("aria-expanded", "false");
  });

  it("fecha ao tocar fora (toque)", async () => {
    const u = userEvent.setup({ pointerEventsCheck: 0 });
    montar();
    await u.click(screen.getByRole("button", { name: "Conta" }));
    await u.pointer([{ keys: "[TouchA>]", target: document.body }, { keys: "[/TouchA]" }]);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("não fecha ao clicar dentro do painel", async () => {
    const u = userEvent.setup();
    montar();
    await u.click(screen.getByRole("button", { name: "Conta" }));
    await u.click(screen.getByText("Administrador"));
    await u.click(screen.getByText("Ana Souza"));
    expect(screen.getByRole("menu")).toBeInTheDocument();
  });

  it("Escape fecha e devolve o foco ao avatar", async () => {
    const u = userEvent.setup();
    const ava = montar();
    await u.click(ava);
    screen.getByRole("button", { name: "Sair" }).focus();
    await u.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(ava).toHaveFocus();
  });

  it("clicar fora em outro botão fecha e ele ainda age", async () => {
    const u = userEvent.setup();
    montar();
    const aoClicar = vi.fn();
    const extra = screen.getByRole("button", { name: "outro botao" });
    extra.addEventListener("click", aoClicar);
    await u.click(screen.getByRole("button", { name: "Conta" }));
    await u.click(extra);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(aoClicar).toHaveBeenCalledTimes(1);
  });
});
