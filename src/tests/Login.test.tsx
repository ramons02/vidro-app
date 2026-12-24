import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Login from "@/components/Login";
import * as api from "@/lib/auth/api";
import { reiniciarParaTeste } from "@/lib/auth/sessao";

vi.mock("next/link", () => ({
  default: ({ href, children, ...resto }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...resto}>
      {children}
    </a>
  ),
}));

const dto: api.LoginDTO = {
  tokenAcesso: "jwt",
  expiraEm: new Date(Date.now() + 15 * 60000).toISOString(),
  senhaProvisoria: false,
  usuario: { id: 1, nome: "Ana Souza", email: "ana@exemplo.com.br", perfil: "ADMIN" },
};

function definirOnline(valor: boolean) {
  vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(valor);
}

beforeEach(() => {
  vi.restoreAllMocks();
  reiniciarParaTeste();
  definirOnline(true);
});

describe("Login", () => {
  it("e-mail inválido mostra a mensagem e não chama a API (FR-003)", async () => {
    const espiao = vi.spyOn(api, "login");
    const u = userEvent.setup();
    render(<Login />);
    await u.type(screen.getByLabelText("E-mail"), "isto-nao-e-email");
    await u.type(screen.getByLabelText("Senha"), "segredo123");
    await u.click(screen.getByRole("button", { name: "Entrar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Informe um e-mail válido.");
    expect(espiao).not.toHaveBeenCalled();
  });

  it("alterna Mostrar e Ocultar a senha (FR-006)", async () => {
    const u = userEvent.setup();
    render(<Login />);
    const campo = screen.getByLabelText("Senha");
    expect(campo).toHaveAttribute("type", "password");
    await u.click(screen.getByRole("button", { name: "Mostrar senha" }));
    expect(campo).toHaveAttribute("type", "text");
    await u.click(screen.getByRole("button", { name: "Ocultar senha" }));
    expect(campo).toHaveAttribute("type", "password");
  });

  it("desabilita o botão durante o envio e envia o pedido uma única vez", async () => {
    let liberar: (r: api.ResultadoLogin) => void = () => {};
    const espiao = vi.spyOn(api, "login").mockReturnValue(
      new Promise<api.ResultadoLogin>((res) => {
        liberar = res;
      }),
    );
    const u = userEvent.setup();
    render(<Login />);
    await u.type(screen.getByLabelText("E-mail"), "  Ana@Exemplo.com.br ");
    await u.type(screen.getByLabelText("Senha"), "segredo123");
    const botao = screen.getByRole("button", { name: "Entrar" });
    await u.click(botao);
    await u.click(botao);
    expect(espiao).toHaveBeenCalledTimes(1);
    expect(espiao).toHaveBeenCalledWith("ana@exemplo.com.br", "segredo123", false);
    expect(screen.getByRole("button", { name: /Entrando/ })).toBeDisabled();
    liberar({ ok: false, tipo: "credencial", mensagem: api.MSG.credencial });
    expect(await screen.findByRole("alert")).toHaveTextContent("E-mail ou senha inválidos.");
    await waitFor(() => expect(screen.getByRole("button", { name: "Entrar" })).toBeEnabled());
  });

  it("sem conexão avisa e não envia, mantendo o que foi digitado (FR-015)", async () => {
    definirOnline(false);
    const espiao = vi.spyOn(api, "login");
    const u = userEvent.setup();
    render(<Login />);
    expect(screen.getByRole("status")).toHaveTextContent("Sem conexão. Conecte-se para entrar.");
    await u.type(screen.getByLabelText("E-mail"), "ana@exemplo.com.br");
    await u.type(screen.getByLabelText("Senha"), "segredo123");
    await u.click(screen.getByRole("button", { name: "Entrar" }));
    expect(espiao).not.toHaveBeenCalled();
    expect(screen.getByLabelText("E-mail")).toHaveValue("ana@exemplo.com.br");
    expect(screen.getByLabelText("Senha")).toHaveValue("segredo123");
  });

  it("falha de rede no envio mostra o aviso de conexão", async () => {
    vi.spyOn(api, "login").mockResolvedValue({
      ok: false,
      tipo: "rede",
      mensagem: api.MSG.semConexao,
    });
    const u = userEvent.setup();
    render(<Login />);
    await u.type(screen.getByLabelText("E-mail"), "ana@exemplo.com.br");
    await u.type(screen.getByLabelText("Senha"), "segredo123");
    await u.click(screen.getByRole("button", { name: "Entrar" }));
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Sem conexão. Conecte-se para entrar.",
    );
  });

  it("mostra a mensagem de usuário desativado e o bloqueio com tempo restante", async () => {
    const espiao = vi.spyOn(api, "login");
    espiao.mockResolvedValueOnce({ ok: false, tipo: "desativado", mensagem: api.MSG.desativado });
    const u = userEvent.setup();
    render(<Login />);
    await u.type(screen.getByLabelText("E-mail"), "ana@exemplo.com.br");
    await u.type(screen.getByLabelText("Senha"), "segredo123");
    await u.click(screen.getByRole("button", { name: "Entrar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Usuário desativado. Fale com um administrador.",
    );
    espiao.mockResolvedValueOnce({
      ok: false,
      tipo: "bloqueado",
      mensagem: "Muitas tentativas. Tente novamente em 12 minutos.",
    });
    await u.click(screen.getByRole("button", { name: "Entrar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Muitas tentativas. Tente novamente em 12 minutos.",
    );
  });

  it("tem Esqueci minha senha, Manter conectado e Voltar ao site", () => {
    render(<Login />);
    expect(screen.getByRole("link", { name: "Esqueci minha senha" })).toBeInTheDocument();
    expect(screen.getByLabelText("Manter conectado")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Voltar ao site/ })).toHaveAttribute("href", "/");
  });

  it("login com sucesso guarda só o perfil, sem token nem senha", async () => {
    vi.spyOn(api, "login").mockResolvedValue({ ok: true, dados: dto });
    const u = userEvent.setup();
    render(<Login />);
    await u.type(screen.getByLabelText("E-mail"), "ana@exemplo.com.br");
    await u.type(screen.getByLabelText("Senha"), "segredo123");
    await u.click(screen.getByRole("button", { name: "Entrar" }));
    await waitFor(() => expect(window.localStorage.getItem("av_perfil")).not.toBeNull());
    const guardado = window.localStorage.getItem("av_perfil") ?? "";
    expect(guardado).not.toContain("ana@exemplo.com.br");
    expect(guardado).toContain("Ana Souza");
    expect(guardado).not.toContain("jwt");
    expect(guardado).not.toContain("segredo123");
  });
});
