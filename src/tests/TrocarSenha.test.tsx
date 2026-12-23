import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import TrocarSenha from "@/components/TrocarSenha";
import * as api from "@/lib/auth/api";
import * as sessao from "@/lib/auth/sessao";

const dtoProvisoria: api.LoginDTO = {
  tokenAcesso: "jwt-restrito",
  expiraEm: new Date(Date.now() + 15 * 60000).toISOString(),
  senhaProvisoria: true,
  usuario: { id: 2, nome: "Bia Lima", email: "bia@exemplo.com.br", perfil: "ADMIN" },
};
const dtoCompleto: api.LoginDTO = { ...dtoProvisoria, tokenAcesso: "jwt-completo", senhaProvisoria: false };

function definirOnline(valor: boolean) {
  vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(valor);
}

beforeEach(() => {
  vi.restoreAllMocks();
  sessao.reiniciarParaTeste();
  definirOnline(true);
  sessao.iniciarSessao(dtoProvisoria, "Provisoria1");
});

const campoNova = () => screen.getByLabelText("Nova senha");
const campoConf = () => screen.getByLabelText("Confirmar nova senha");
const salvar = () => screen.getByRole("button", { name: /Salvar e entrar|Salvando/ });

describe("TrocarSenha", () => {
  it("mostra as quatro regras pendentes e o botão desabilitado de início", () => {
    render(<TrocarSenha />);
    expect(screen.getByRole("heading", { name: "Crie sua nova senha" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
    expect(salvar()).toBeDisabled();
  });

  it("atualiza o checklist em tempo real e libera o botão com tudo cumprido", async () => {
    const u = userEvent.setup();
    render(<TrocarSenha />);
    await u.type(campoNova(), "abc");
    const itens = screen.getAllByRole("listitem");
    expect(itens[0]).not.toHaveClass("ok");
    await u.type(campoNova(), "defgh1");
    expect(itens[0]).toHaveClass("ok");
    expect(itens[1]).toHaveClass("ok");
    expect(itens[2]).toHaveClass("ok");
    expect(itens[3]).not.toHaveClass("ok");
    expect(salvar()).toBeDisabled();
    await u.type(campoConf(), "abcdefgh1");
    expect(itens[3]).toHaveClass("ok");
    expect(salvar()).toBeEnabled();
  });

  it("nova senha igual à provisória mantém o botão desabilitado", async () => {
    const u = userEvent.setup();
    render(<TrocarSenha />);
    await u.type(campoNova(), "Provisoria1");
    await u.type(campoConf(), "Provisoria1");
    expect(screen.getAllByRole("listitem")[2]).not.toHaveClass("ok");
    expect(salvar()).toBeDisabled();
  });

  it("Mostrar e Ocultar agem sobre os dois campos ao mesmo tempo (CA-7)", async () => {
    const u = userEvent.setup();
    render(<TrocarSenha />);
    expect(campoNova()).toHaveAttribute("type", "password");
    expect(campoConf()).toHaveAttribute("type", "password");
    await u.click(screen.getByRole("button", { name: "Mostrar senha" }));
    expect(campoNova()).toHaveAttribute("type", "text");
    expect(campoConf()).toHaveAttribute("type", "text");
    await u.click(screen.getByRole("button", { name: "Ocultar senha" }));
    expect(campoNova()).toHaveAttribute("type", "password");
    expect(campoConf()).toHaveAttribute("type", "password");
  });

  it("limita a digitação a 128 caracteres", () => {
    render(<TrocarSenha />);
    expect(campoNova()).toHaveAttribute("maxlength", "128");
    expect(campoConf()).toHaveAttribute("maxlength", "128");
  });

  it("salva uma única vez com duplo toque e abre a sessão completa com aviso (CA-4)", async () => {
    let liberar: (r: api.ResultadoTroca) => void = () => {};
    const espiao = vi.spyOn(api, "trocarSenha").mockReturnValue(
      new Promise<api.ResultadoTroca>((res) => {
        liberar = res;
      }),
    );
    const u = userEvent.setup();
    render(<TrocarSenha />);
    await u.type(campoNova(), " novaSenha1 ");
    await u.type(campoConf(), " novaSenha1 ");
    const botao = salvar();
    await u.click(botao);
    await u.click(botao);
    expect(espiao).toHaveBeenCalledTimes(1);
    expect(espiao).toHaveBeenCalledWith("jwt-restrito", " novaSenha1 ", " novaSenha1 ");
    expect(screen.getByRole("button", { name: /Salvando/ })).toBeDisabled();
    await act(async () => liberar({ ok: true, dados: dtoCompleto }));
    expect(sessao.obterToken()).toBe("jwt-completo");
    expect(sessao.obterProvisoria()).toBeNull();
    expect(window.localStorage.getItem("av_perfil")).not.toContain("novaSenha1");
  });

  it("mostra os erros por campo da API e mantém o que foi digitado", async () => {
    vi.spyOn(api, "trocarSenha").mockResolvedValue({
      ok: false,
      tipo: "validacao",
      mensagem: "Corrija os campos indicados.",
      erros: [{ campo: "senhaNova", mensagem: "A senha deve ter ao menos 1 letra e 1 número." }],
    });
    const u = userEvent.setup();
    render(<TrocarSenha />);
    await u.type(campoNova(), "novaSenha1");
    await u.type(campoConf(), "novaSenha1");
    await u.click(salvar());
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "A senha deve ter ao menos 1 letra e 1 número.",
    );
    expect(campoNova()).toHaveValue("novaSenha1");
    await waitFor(() => expect(salvar()).toBeEnabled());
  });

  it("sem conexão avisa e não envia, preservando os campos (FR-011)", async () => {
    definirOnline(false);
    const espiao = vi.spyOn(api, "trocarSenha");
    const u = userEvent.setup();
    render(<TrocarSenha />);
    await u.type(campoNova(), "novaSenha1");
    await u.type(campoConf(), "novaSenha1");
    await u.click(salvar());
    expect(espiao).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Sem conexão. Conecte-se para salvar a senha.",
    );
    expect(campoNova()).toHaveValue("novaSenha1");
    expect(campoConf()).toHaveValue("novaSenha1");
  });

  it("falha de rede no envio mostra o aviso de conexão", async () => {
    vi.spyOn(api, "trocarSenha").mockResolvedValue({
      ok: false,
      tipo: "rede",
      mensagem: api.MSG.semConexaoTroca,
    });
    const u = userEvent.setup();
    render(<TrocarSenha />);
    await u.type(campoNova(), "novaSenha1");
    await u.type(campoConf(), "novaSenha1");
    await u.click(salvar());
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Sem conexão. Conecte-se para salvar a senha.",
    );
  });

  it("sessão restrita expirada volta ao login sem trocar nada", async () => {
    vi.spyOn(api, "trocarSenha").mockResolvedValue({
      ok: false,
      tipo: "sessao",
      mensagem: api.MSG.sessao,
    });
    const u = userEvent.setup();
    render(<TrocarSenha />);
    await u.type(campoNova(), "novaSenha1");
    await u.type(campoConf(), "novaSenha1");
    await u.click(salvar());
    await waitFor(() => expect(sessao.obterToken()).toBeNull());
  });

  it("Cancelar e sair encerra a sessão restrita (CA-6)", async () => {
    const espiao = vi.spyOn(api, "sair").mockResolvedValue({ ok: true, rede: false });
    const u = userEvent.setup();
    render(<TrocarSenha />);
    await u.click(screen.getByRole("button", { name: /Cancelar e sair/ }));
    expect(espiao).toHaveBeenCalledWith("jwt-restrito");
    await waitFor(() => expect(sessao.obterToken()).toBeNull());
    expect(sessao.obterProvisoria()).toBeNull();
  });
});
