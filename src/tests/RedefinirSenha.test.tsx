import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import RedefinirSenha from "@/components/RedefinirSenha";
import * as api from "@/lib/auth/api";
import * as sessao from "@/lib/auth/sessao";

const mocks = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace, push: vi.fn() }),
}));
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

function abrirComToken(token = "tok-secreto") {
  window.history.pushState({}, "", `/sistema/redefinir-senha${token ? `?token=${token}` : ""}`);
}

beforeEach(() => {
  vi.restoreAllMocks();
  mocks.replace.mockReset();
  sessao.reiniciarParaTeste();
  definirOnline(true);
  abrirComToken();
});

const campoNova = () => screen.getByLabelText("Nova senha");
const campoConf = () => screen.getByLabelText("Confirmar nova senha");
const salvar = () => screen.getByRole("button", { name: /Salvar nova senha|Salvando/ });

describe("RedefinirSenha", () => {
  it("valida o link, remove o token da barra de endereço e mostra o formulário (CA-4)", async () => {
    const validar = vi.spyOn(api, "validarLink").mockResolvedValue({ ok: true });
    render(<RedefinirSenha />);
    expect(await screen.findByRole("heading", { name: "Definir nova senha" })).toBeInTheDocument();
    expect(validar).toHaveBeenCalledWith("tok-secreto");
    expect(window.location.search).toBe("");
    expect(window.location.href).not.toContain("tok-secreto");
  });

  it("checklist em tempo real, sem a regra da provisória, e botão desabilitado até cumprir tudo", async () => {
    vi.spyOn(api, "validarLink").mockResolvedValue({ ok: true });
    const u = userEvent.setup();
    render(<RedefinirSenha />);
    await screen.findByRole("heading", { name: "Definir nova senha" });
    const itens = screen.getAllByRole("listitem");
    expect(itens).toHaveLength(3);
    expect(screen.queryByText(/Diferente da senha provisória/)).not.toBeInTheDocument();
    expect(salvar()).toBeDisabled();
    await u.type(campoNova(), "novaSenha1");
    expect(itens[0]).toHaveClass("ok");
    expect(itens[1]).toHaveClass("ok");
    expect(itens[2]).not.toHaveClass("ok");
    await u.type(campoConf(), "novaSenha1");
    expect(salvar()).toBeEnabled();
    await u.click(screen.getByRole("button", { name: "Mostrar senha" }));
    expect(campoNova()).toHaveAttribute("type", "text");
    expect(campoConf()).toHaveAttribute("type", "text");
  });

  it("link inválido avisa e oferece pedir outro (CA-5)", async () => {
    vi.spyOn(api, "validarLink").mockResolvedValue({
      ok: false,
      tipo: "invalido",
      mensagem: api.MSG.linkInvalido,
    });
    render(<RedefinirSenha />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Este link não é mais válido. Peça um novo link.",
    );
    expect(screen.getByRole("link", { name: "Pedir novo link" })).toHaveAttribute(
      "href",
      "/sistema/recuperar-senha",
    );
    expect(screen.queryByLabelText("Nova senha")).not.toBeInTheDocument();
  });

  it("sem token na barra de endereço é tratado como link inválido, sem chamar a API", async () => {
    abrirComToken("");
    const validar = vi.spyOn(api, "validarLink");
    render(<RedefinirSenha />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Este link não é mais válido.");
    expect(validar).not.toHaveBeenCalled();
  });

  it("falha de rede ao validar oferece tentar novamente", async () => {
    const validar = vi
      .spyOn(api, "validarLink")
      .mockResolvedValueOnce({ ok: false, tipo: "rede", mensagem: api.MSG.semConexaoRecuperar })
      .mockResolvedValueOnce({ ok: true });
    const u = userEvent.setup();
    render(<RedefinirSenha />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Sem conexão. Conecte-se para recuperar a senha.",
    );
    await u.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByLabelText("Nova senha")).toBeInTheDocument();
    expect(validar).toHaveBeenCalledTimes(2);
    expect(validar).toHaveBeenLastCalledWith("tok-secreto");
  });

  it("salva uma única vez e leva ao login com a mensagem de sucesso (CA-4)", async () => {
    vi.spyOn(api, "validarLink").mockResolvedValue({ ok: true });
    let liberar: (r: api.ResultadoRedefinicao) => void = () => {};
    const redefinir = vi.spyOn(api, "redefinirSenha").mockReturnValue(
      new Promise<api.ResultadoRedefinicao>((res) => {
        liberar = res;
      }),
    );
    const u = userEvent.setup();
    render(<RedefinirSenha />);
    await screen.findByLabelText("Nova senha");
    await u.type(campoNova(), "novaSenha1");
    await u.type(campoConf(), "novaSenha1");
    const botao = salvar();
    await u.click(botao);
    await u.click(botao);
    expect(redefinir).toHaveBeenCalledTimes(1);
    expect(redefinir).toHaveBeenCalledWith("tok-secreto", "novaSenha1", "novaSenha1");
    await act(async () =>
      liberar({ ok: true, mensagem: "Senha alterada com sucesso. Entre com a nova senha." }),
    );
    expect(mocks.replace).toHaveBeenCalledWith("/sistema");
  });

  it("link recusado na hora de salvar mostra a tela de link inválido", async () => {
    vi.spyOn(api, "validarLink").mockResolvedValue({ ok: true });
    vi.spyOn(api, "redefinirSenha").mockResolvedValue({
      ok: false,
      tipo: "invalido",
      mensagem: api.MSG.linkInvalido,
    });
    const u = userEvent.setup();
    render(<RedefinirSenha />);
    await screen.findByLabelText("Nova senha");
    await u.type(campoNova(), "novaSenha1");
    await u.type(campoConf(), "novaSenha1");
    await u.click(salvar());
    expect(await screen.findByRole("link", { name: "Pedir novo link" })).toBeInTheDocument();
  });

  it("erro por campo da API aparece e preserva o digitado", async () => {
    vi.spyOn(api, "validarLink").mockResolvedValue({ ok: true });
    vi.spyOn(api, "redefinirSenha").mockResolvedValue({
      ok: false,
      tipo: "validacao",
      mensagem: "Corrija os campos indicados.",
      erros: [{ campo: "senhaNova", mensagem: "A senha deve ter ao menos 1 letra e 1 número." }],
    });
    const u = userEvent.setup();
    render(<RedefinirSenha />);
    await screen.findByLabelText("Nova senha");
    await u.type(campoNova(), "novaSenha1");
    await u.type(campoConf(), "novaSenha1");
    await u.click(salvar());
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "A senha deve ter ao menos 1 letra e 1 número.",
    );
    expect(campoNova()).toHaveValue("novaSenha1");
    await waitFor(() => expect(salvar()).toBeEnabled());
  });

  it("sem conexão ao salvar avisa e mantém os campos (FR-011)", async () => {
    vi.spyOn(api, "validarLink").mockResolvedValue({ ok: true });
    const redefinir = vi.spyOn(api, "redefinirSenha");
    const u = userEvent.setup();
    render(<RedefinirSenha />);
    await screen.findByLabelText("Nova senha");
    await u.type(campoNova(), "novaSenha1");
    await u.type(campoConf(), "novaSenha1");
    definirOnline(false);
    await u.click(salvar());
    expect(redefinir).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Sem conexão. Conecte-se para recuperar a senha.",
    );
    expect(campoNova()).toHaveValue("novaSenha1");
  });
});
