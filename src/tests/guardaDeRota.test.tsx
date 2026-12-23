import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SessaoGuarda from "@/components/SessaoGuarda";
import * as api from "@/lib/auth/api";
import * as sessao from "@/lib/auth/sessao";

const mocks = vi.hoisted(() => ({ caminho: "/sistema", replace: vi.fn() }));

vi.mock("next/navigation", () => ({
  usePathname: () => mocks.caminho,
  useRouter: () => ({ replace: mocks.replace, push: vi.fn() }),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...resto }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...resto}>
      {children}
    </a>
  ),
}));

function dto(provisoria: boolean): api.LoginDTO {
  return {
    tokenAcesso: "jwt",
    expiraEm: new Date(Date.now() + 15 * 60000).toISOString(),
    senhaProvisoria: provisoria,
    usuario: { id: 2, nome: "Bia Lima", email: "bia@exemplo.com.br", perfil: "ADMIN" },
  };
}

beforeEach(() => {
  vi.restoreAllMocks();
  mocks.replace.mockReset();
  sessao.reiniciarParaTeste();
  vi.spyOn(api, "renovar").mockReturnValue(new Promise(() => {}));
});

describe("guarda de rota de /sistema", () => {
  it("sessão restrita fora da troca é redirecionada à troca e não vê a tela (CA-1)", () => {
    mocks.caminho = "/sistema";
    sessao.iniciarSessao(dto(true), "x");
    render(
      <SessaoGuarda>
        <p>conteúdo do sistema</p>
      </SessaoGuarda>,
    );
    expect(screen.queryByText("conteúdo do sistema")).not.toBeInTheDocument();
    expect(mocks.replace).toHaveBeenCalledWith("/sistema/trocar-senha");
  });

  it("sessão restrita na troca vê a tela de troca", () => {
    mocks.caminho = "/sistema/trocar-senha";
    sessao.iniciarSessao(dto(true), "x");
    render(
      <SessaoGuarda>
        <p>tela de troca</p>
      </SessaoGuarda>,
    );
    expect(screen.getByText("tela de troca")).toBeInTheDocument();
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("conta que já trocou a senha e abre a troca vai ao Início sem erro", () => {
    mocks.caminho = "/sistema/trocar-senha";
    sessao.iniciarSessao(dto(false));
    render(
      <SessaoGuarda>
        <p>tela de troca</p>
      </SessaoGuarda>,
    );
    expect(screen.queryByText("tela de troca")).not.toBeInTheDocument();
    expect(mocks.replace).toHaveBeenCalledWith("/sistema");
  });

  it("depois da troca mostra o aviso na casca do sistema", () => {
    mocks.caminho = "/sistema";
    sessao.iniciarSessao(dto(true), "x");
    render(
      <SessaoGuarda>
        <p>início</p>
      </SessaoGuarda>,
    );
    act(() => sessao.concluirTrocaSenha(dto(false)));
    expect(screen.getByText("início")).toBeInTheDocument();
    expect(screen.getByText("Senha alterada com sucesso")).toHaveAttribute("role", "status");
  });

  it("telas de recuperação de senha abrem sem sessão, sem passar pelo login", () => {
    for (const rota of ["/sistema/recuperar-senha", "/sistema/redefinir-senha"]) {
      mocks.caminho = rota;
      sessao.reiniciarParaTeste();
      const { unmount } = render(
        <SessaoGuarda>
          <p>tela pública</p>
        </SessaoGuarda>,
      );
      expect(screen.getByText("tela pública")).toBeInTheDocument();
      expect(screen.queryByRole("heading", { name: "Entrar" })).not.toBeInTheDocument();
      unmount();
    }
  });
});
