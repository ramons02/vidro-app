import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SessaoGuarda from "@/components/SessaoGuarda";
import * as sessao from "@/lib/auth/sessao";

vi.mock("next/navigation", () => ({ usePathname: () => "/sistema", useRouter: () => ({ replace: vi.fn(), push: vi.fn() }), useSearchParams: () => new URLSearchParams() }));
vi.mock("next/link", () => ({ default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => <a href={href} {...r}>{children}</a> }));

const PERFIL = { id: 1, nome: "Ramon Teste", email: "ramon@exemplo.com.br", perfil: "ADMIN", senhaProvisoria: false };

beforeEach(() => {
  vi.restoreAllMocks();
  sessao.reiniciarParaTeste();
  vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
  vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Failed to fetch"));
});

describe("abrir o app sem conexão", () => {
  it("com perfil guardado abre direto, sem passar pelo login (CA-1)", async () => {
    window.localStorage.setItem("av_perfil", JSON.stringify(PERFIL));
    render(<SessaoGuarda>{<p>Conteúdo do início</p>}</SessaoGuarda>);
    expect(await screen.findByText("Conteúdo do início")).toBeInTheDocument();
    expect(screen.queryByLabelText("E-mail")).toBeNull();
  });

  it("sem perfil guardado pede conexão para entrar pela primeira vez (CA-1)", async () => {
    render(<SessaoGuarda>{<p>Conteúdo do início</p>}</SessaoGuarda>);
    expect(await screen.findByText("Conecte-se para entrar pela primeira vez.")).toBeInTheDocument();
    expect(screen.queryByText("Conteúdo do início")).toBeNull();
  });
});
