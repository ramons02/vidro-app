import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import RecuperarSenha from "@/components/RecuperarSenha";
import * as api from "@/lib/auth/api";

vi.mock("next/link", () => ({
  default: ({ href, children, ...resto }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...resto}>
      {children}
    </a>
  ),
}));

function definirOnline(valor: boolean) {
  vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(valor);
}

beforeEach(() => {
  vi.restoreAllMocks();
  definirOnline(true);
});

const campo = () => screen.getByLabelText("E-mail");
const enviar = () => screen.getByRole("button", { name: /Enviar link|Enviando/ });

describe("RecuperarSenha", () => {
  it("mostra o campo de e-mail e o botão Enviar link (CA-1)", () => {
    render(<RecuperarSenha />);
    expect(screen.getByRole("heading", { name: "Recuperar senha" })).toBeInTheDocument();
    expect(campo()).toBeInTheDocument();
    expect(enviar()).toBeInTheDocument();
  });

  it("e-mail inválido mostra a mensagem e não chama a API (CA-2)", async () => {
    const espiao = vi.spyOn(api, "recuperarSenha");
    const u = userEvent.setup();
    render(<RecuperarSenha />);
    await u.type(campo(), "isto-nao-e-email");
    await u.click(enviar());
    expect(await screen.findByRole("alert")).toHaveTextContent("Informe um e-mail válido.");
    expect(espiao).not.toHaveBeenCalled();
  });

  it("e-mail válido mostra sempre a mesma mensagem e envia normalizado (CA-3)", async () => {
    const espiao = vi
      .spyOn(api, "recuperarSenha")
      .mockResolvedValue({ ok: true, mensagem: api.MSG.recuperacaoPedida });
    const u = userEvent.setup();
    render(<RecuperarSenha />);
    await u.type(campo(), "  Ana@Exemplo.com.br ");
    await u.click(enviar());
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Se o e-mail estiver cadastrado, você receberá o link em instantes.",
    );
    expect(espiao).toHaveBeenCalledWith("ana@exemplo.com.br");
    expect(screen.queryByRole("button", { name: "Enviar link" })).not.toBeInTheDocument();
  });

  it("duplo toque envia o pedido uma única vez", async () => {
    let liberar: (r: api.ResultadoPedido) => void = () => {};
    const espiao = vi.spyOn(api, "recuperarSenha").mockReturnValue(
      new Promise<api.ResultadoPedido>((res) => {
        liberar = res;
      }),
    );
    const u = userEvent.setup();
    render(<RecuperarSenha />);
    await u.type(campo(), "ana@exemplo.com.br");
    const botao = enviar();
    await u.click(botao);
    await u.click(botao);
    expect(espiao).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: /Enviando/ })).toBeDisabled();
    liberar({ ok: true, mensagem: api.MSG.recuperacaoPedida });
    await waitFor(() => expect(screen.getByRole("status")).toBeInTheDocument());
  });

  it("sem conexão avisa, não envia e mantém o e-mail (FR-011)", async () => {
    definirOnline(false);
    const espiao = vi.spyOn(api, "recuperarSenha");
    const u = userEvent.setup();
    render(<RecuperarSenha />);
    await u.type(campo(), "ana@exemplo.com.br");
    await u.click(enviar());
    expect(espiao).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Sem conexão. Conecte-se para recuperar a senha.",
    );
    expect(campo()).toHaveValue("ana@exemplo.com.br");
  });

  it("falha de rede no envio mostra o aviso e libera nova tentativa", async () => {
    vi.spyOn(api, "recuperarSenha").mockResolvedValue({
      ok: false,
      tipo: "rede",
      mensagem: api.MSG.semConexaoRecuperar,
    });
    const u = userEvent.setup();
    render(<RecuperarSenha />);
    await u.type(campo(), "ana@exemplo.com.br");
    await u.click(enviar());
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Sem conexão. Conecte-se para recuperar a senha.",
    );
    expect(enviar()).toBeEnabled();
    expect(campo()).toHaveValue("ana@exemplo.com.br");
  });

  it("tem Voltar para o login apontando para /sistema (CA-6)", () => {
    render(<RecuperarSenha />);
    expect(screen.getByRole("link", { name: /Voltar para o login/ })).toHaveAttribute(
      "href",
      "/sistema",
    );
  });
});
