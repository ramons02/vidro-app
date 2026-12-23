import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Usuarios from "@/components/Usuarios";
import * as sessao from "@/lib/auth/sessao";
import * as api from "@/lib/usuarios/api";
import * as gerador from "@/lib/usuarios/geradorSenha";

function usuario(parcial: Partial<api.UsuarioLista>): api.UsuarioLista {
  return {
    id: 1,
    nome: "Ana Souza",
    email: "ana@exemplo.com.br",
    perfil: "ADMIN",
    situacao: "ATIVO",
    provisoriaVencida: false,
    voce: false,
    ...parcial,
  };
}

const LISTA = [
  usuario({ id: 1, voce: true }),
  usuario({ id: 2, nome: "Bia Lima", email: "bia@exemplo.com.br", situacao: "AGUARDANDO_PRIMEIRO_ACESSO" }),
  usuario({ id: 3, nome: "Caio Dias", email: "caio@exemplo.com.br", situacao: "DESATIVADO" }),
  usuario({
    id: 4,
    nome: "Duda Reis",
    email: "duda@exemplo.com.br",
    situacao: "AGUARDANDO_PRIMEIRO_ACESSO",
    provisoriaVencida: true,
  }),
];

function ok<T>(dados: T, mensagem = "ok"): api.Resultado<T> {
  return { ok: true, dados, mensagem };
}

function definirOnline(valor: boolean) {
  vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(valor);
}

function linhaDe(nome: string) {
  return screen.getByText(nome, { exact: false }).closest("li") as HTMLElement;
}

beforeEach(() => {
  vi.restoreAllMocks();
  sessao.reiniciarParaTeste();
  definirOnline(true);
  vi.spyOn(api, "listarUsuarios").mockResolvedValue(ok(LISTA));
});

describe("Usuarios: lista", () => {
  it("mostra nome, e-mail, perfil, situação e a marca (você) (CA-1)", async () => {
    render(<Usuarios />);
    expect(await screen.findByText("Bia Lima")).toBeInTheDocument();
    const eu = linhaDe("Ana Souza");
    expect(within(eu).getByText("(você)")).toBeInTheDocument();
    expect(within(eu).getByText("ana@exemplo.com.br")).toBeInTheDocument();
    expect(within(eu).getByText("Administrador")).toBeInTheDocument();
    expect(within(eu).getByText("Ativo")).toBeInTheDocument();
    expect(within(linhaDe("Bia Lima")).getByText("Aguardando 1º acesso")).toBeInTheDocument();
    expect(within(linhaDe("Caio Dias")).getByText("Desativado")).toBeInTheDocument();
    expect(screen.getAllByText("(você)")).toHaveLength(1);
  });

  it("sinaliza Provisória vencida e indica Redefinir senha como ação (FR-013)", async () => {
    render(<Usuarios />);
    await screen.findByText("Duda Reis");
    const linha = linhaDe("Duda Reis");
    expect(within(linha).getByText("Provisória vencida")).toBeInTheDocument();
    expect(within(linha).queryByText("Aguardando 1º acesso")).not.toBeInTheDocument();
    expect(within(linha).getByRole("button", { name: /Redefinir senha/ })).toHaveClass("destaque");
  });

  it("o próprio usuário não tem Desativar nem Redefinir senha; os demais têm (CA-8)", async () => {
    render(<Usuarios />);
    await screen.findByText("Bia Lima");
    const eu = linhaDe("Ana Souza");
    expect(within(eu).queryByRole("button")).not.toBeInTheDocument();
    const bia = linhaDe("Bia Lima");
    expect(within(bia).getByRole("button", { name: /Redefinir senha/ })).toBeInTheDocument();
    expect(within(bia).getByRole("button", { name: /Desativar/ })).toBeInTheDocument();
    const caio = linhaDe("Caio Dias");
    expect(within(caio).getByRole("button", { name: /Reativar/ })).toBeInTheDocument();
    expect(within(caio).queryByRole("button", { name: /Desativar/ })).not.toBeInTheDocument();
  });

  it("sem conexão avisa e não busca nem exibe dados (FR-014)", async () => {
    definirOnline(false);
    const espiao = vi.mocked(api.listarUsuarios);
    render(<Usuarios />);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Sem conexão. A gestão de usuários exige conexão.",
    );
    expect(espiao).not.toHaveBeenCalled();
    expect(screen.queryByText("Bia Lima")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Novo administrador/ })).not.toBeInTheDocument();
  });

  it("falha de rede ao listar mostra o aviso, sem dados", async () => {
    vi.mocked(api.listarUsuarios).mockResolvedValue({
      ok: false,
      tipo: "rede",
      mensagem: api.MSG_USUARIOS.semConexao,
      erros: [],
    });
    render(<Usuarios />);
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "Sem conexão. A gestão de usuários exige conexão.",
      ),
    );
    expect(screen.queryByText("Ana Souza")).not.toBeInTheDocument();
  });

  it("sessão expirada ao listar volta ao login", async () => {
    sessao.iniciarSessao({
      tokenAcesso: "t",
      expiraEm: new Date(Date.now() + 900000).toISOString(),
      senhaProvisoria: false,
      usuario: { id: 1, nome: "Ana", email: "a@x.com", perfil: "ADMIN" },
    });
    vi.mocked(api.listarUsuarios).mockResolvedValue({
      ok: false,
      tipo: "sessao",
      mensagem: "Sessão expirada. Entre novamente.",
      erros: [],
    });
    render(<Usuarios />);
    await waitFor(() => expect(sessao.obterToken()).toBeNull());
  });
});

describe("Usuarios: novo administrador", () => {
  async function abrirFormulario() {
    const u = userEvent.setup();
    render(<Usuarios />);
    await screen.findByText("Bia Lima");
    await u.click(screen.getByRole("button", { name: "+ Novo administrador" }));
    return u;
  }

  it("mostra o formulário com o perfil travado em Administrador (FR-009)", async () => {
    await abrirFormulario();
    expect(screen.getByLabelText("Perfil")).toBeDisabled();
    expect(screen.getByLabelText("Perfil")).toHaveValue("Administrador");
    expect(screen.getByLabelText("Nome")).toBeInTheDocument();
    expect(screen.getByLabelText("E-mail")).toBeInTheDocument();
    expect(screen.getByLabelText("Senha provisória")).toBeInTheDocument();
  });

  it("valida nome, e-mail e senha antes de chamar a API (CA-3)", async () => {
    const criar = vi.spyOn(api, "criarUsuario");
    const u = await abrirFormulario();
    await u.click(screen.getByRole("button", { name: "Criar" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Informe o nome.");
    await u.type(screen.getByLabelText("Nome"), "Eva Costa");
    await u.type(screen.getByLabelText("E-mail"), "invalido");
    await u.click(screen.getByRole("button", { name: "Criar" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Informe um e-mail válido.");
    await u.clear(screen.getByLabelText("E-mail"));
    await u.type(screen.getByLabelText("E-mail"), "eva@exemplo.com.br");
    await u.type(screen.getByLabelText("Senha provisória"), "curta1");
    await u.click(screen.getByRole("button", { name: "Criar" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "A senha provisória deve ter pelo menos 8 caracteres.",
    );
    expect(criar).not.toHaveBeenCalled();
  });

  it("Gerar preenche uma senha de 10 caracteres (CA-4)", async () => {
    vi.spyOn(gerador, "gerarSenhaProvisoria").mockReturnValue("Ab3dEf7hJk");
    const u = await abrirFormulario();
    await u.click(screen.getByRole("button", { name: "Gerar" }));
    expect(screen.getByLabelText("Senha provisória")).toHaveValue("Ab3dEf7hJk");
  });

  it("mostra o erro da API, como e-mail duplicado, e mantém o formulário (CA-3)", async () => {
    vi.spyOn(api, "criarUsuario").mockResolvedValue({
      ok: false,
      tipo: "recusada",
      mensagem: "Já existe um usuário com esse e-mail.",
      erros: [],
    });
    const u = await abrirFormulario();
    await u.type(screen.getByLabelText("Nome"), "Eva Costa");
    await u.type(screen.getByLabelText("E-mail"), "bia@exemplo.com.br");
    await u.type(screen.getByLabelText("Senha provisória"), "Abcdefg12");
    await u.click(screen.getByRole("button", { name: "Criar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Já existe um usuário com esse e-mail.");
    expect(screen.getByLabelText("Nome")).toHaveValue("Eva Costa");
  });

  it("cria uma única vez com duplo toque e mostra a senha uma vez (CA-2, CA-5)", async () => {
    let liberar: (r: api.Resultado<api.UsuarioLista>) => void = () => {};
    const criar = vi.spyOn(api, "criarUsuario").mockReturnValue(
      new Promise((res) => {
        liberar = res;
      }),
    );
    const u = await abrirFormulario();
    await u.type(screen.getByLabelText("Nome"), "Eva Costa");
    await u.type(screen.getByLabelText("E-mail"), "  Eva@Exemplo.com.br ");
    await u.type(screen.getByLabelText("Senha provisória"), "Abcdefg12");
    const botao = screen.getByRole("button", { name: "Criar" });
    await u.click(botao);
    await u.click(botao);
    expect(criar).toHaveBeenCalledTimes(1);
    expect(criar).toHaveBeenCalledWith({
      nome: "Eva Costa",
      email: "eva@exemplo.com.br",
      senhaProvisoria: "Abcdefg12",
    });
    vi.mocked(api.listarUsuarios).mockResolvedValue(
      ok([...LISTA, usuario({ id: 5, nome: "Eva Costa", email: "eva@exemplo.com.br", situacao: "AGUARDANDO_PRIMEIRO_ACESSO" })]),
    );
    await act(async () => liberar(ok(usuario({ id: 5 }), "Administrador Eva Costa criado.")));
    const aviso = await screen.findByTestId("aviso-senha");
    expect(aviso).toHaveTextContent("Administrador Eva Costa criado.");
    expect(aviso).toHaveTextContent("Abcdefg12");
    expect(aviso).toHaveTextContent("Será pedida a troca da senha no primeiro acesso");
    expect(aviso).toHaveTextContent("não será mostrada de novo");
    expect(await screen.findByText("Eva Costa")).toBeInTheDocument();
    expect(screen.queryByLabelText("Nome")).not.toBeInTheDocument();
  });
});

describe("Usuarios: senha provisória mostrada uma vez", () => {
  it("some em Entendi e não vai para localStorage nem sessionStorage (CA-5, SC-004)", async () => {
    vi.spyOn(api, "criarUsuario").mockResolvedValue(ok(usuario({ id: 5 }), "Administrador Eva criado."));
    const u = userEvent.setup();
    render(<Usuarios />);
    await screen.findByText("Bia Lima");
    await u.click(screen.getByRole("button", { name: "+ Novo administrador" }));
    await u.type(screen.getByLabelText("Nome"), "Eva");
    await u.type(screen.getByLabelText("E-mail"), "eva@exemplo.com.br");
    await u.type(screen.getByLabelText("Senha provisória"), "SegredoXyz9");
    await u.click(screen.getByRole("button", { name: "Criar" }));
    expect(await screen.findByTestId("aviso-senha")).toHaveTextContent("SegredoXyz9");
    expect(JSON.stringify({ ...window.localStorage })).not.toContain("SegredoXyz9");
    expect(JSON.stringify({ ...window.sessionStorage })).not.toContain("SegredoXyz9");
    await u.click(screen.getByRole("button", { name: "Entendi" }));
    expect(screen.queryByTestId("aviso-senha")).not.toBeInTheDocument();
    expect(document.body).not.toHaveTextContent("SegredoXyz9");
  });

  it("some ao sair da tela (navegação)", async () => {
    vi.spyOn(api, "redefinirSenhaUsuario").mockResolvedValue(
      ok({ senhaProvisoria: "Ab3dEf7hJk" }, "Nova senha provisória gerada para Bia Lima."),
    );
    const u = userEvent.setup();
    const { unmount } = render(<Usuarios />);
    await screen.findByText("Bia Lima");
    await u.click(within(linhaDe("Bia Lima")).getByRole("button", { name: /Redefinir senha/ }));
    expect(await screen.findByTestId("aviso-senha")).toHaveTextContent("Ab3dEf7hJk");
    unmount();
    render(<Usuarios />);
    await screen.findByText("Bia Lima");
    expect(screen.queryByTestId("aviso-senha")).not.toBeInTheDocument();
    expect(document.body).not.toHaveTextContent("Ab3dEf7hJk");
  });
});

describe("Usuarios: redefinir, desativar e reativar", () => {
  it("Redefinir senha mostra a nova provisória uma vez (CA-6)", async () => {
    const redefinir = vi.spyOn(api, "redefinirSenhaUsuario").mockResolvedValue(
      ok({ senhaProvisoria: "Ab3dEf7hJk" }, "Nova senha provisória gerada para Bia Lima."),
    );
    const u = userEvent.setup();
    render(<Usuarios />);
    await screen.findByText("Bia Lima");
    await u.click(within(linhaDe("Bia Lima")).getByRole("button", { name: /Redefinir senha/ }));
    expect(redefinir).toHaveBeenCalledWith(2);
    const aviso = await screen.findByTestId("aviso-senha");
    expect(aviso).toHaveTextContent("Nova senha provisória gerada para Bia Lima.");
    expect(aviso).toHaveTextContent("Ab3dEf7hJk");
  });

  it("Desativar e Reativar chamam a API, recarregam a lista e avisam (CA-7)", async () => {
    const desativar = vi.spyOn(api, "desativarUsuario").mockResolvedValue(ok(usuario({ id: 2 })));
    const reativar = vi.spyOn(api, "reativarUsuario").mockResolvedValue(ok(usuario({ id: 3 })));
    const notificar = vi.spyOn(sessao, "notificar");
    const u = userEvent.setup();
    render(<Usuarios />);
    await screen.findByText("Bia Lima");
    await u.click(within(linhaDe("Bia Lima")).getByRole("button", { name: /Desativar/ }));
    expect(desativar).toHaveBeenCalledWith(2);
    await waitFor(() => expect(notificar).toHaveBeenCalledWith("Usuário desativado"));
    await u.click(within(linhaDe("Caio Dias")).getByRole("button", { name: /Reativar/ }));
    expect(reativar).toHaveBeenCalledWith(3);
    await waitFor(() => expect(notificar).toHaveBeenCalledWith("Usuário reativado"));
    expect(vi.mocked(api.listarUsuarios).mock.calls.length).toBeGreaterThanOrEqual(3);
  });

  it("duplo toque em Desativar envia uma única vez", async () => {
    let liberar: (r: api.Resultado<api.UsuarioLista>) => void = () => {};
    const desativar = vi.spyOn(api, "desativarUsuario").mockReturnValue(
      new Promise((res) => {
        liberar = res;
      }),
    );
    const u = userEvent.setup();
    render(<Usuarios />);
    await screen.findByText("Bia Lima");
    const botao = within(linhaDe("Bia Lima")).getByRole("button", { name: /Desativar/ });
    await u.click(botao);
    await u.click(botao);
    expect(desativar).toHaveBeenCalledTimes(1);
    expect(botao).toBeDisabled();
    await act(async () => liberar(ok(usuario({ id: 2 }))));
  });

  it("mostra a recusa da API ao desativar a si mesmo por chamada direta", async () => {
    vi.spyOn(api, "desativarUsuario").mockResolvedValue({
      ok: false,
      tipo: "recusada",
      mensagem: "Você não pode desativar a si mesmo.",
      erros: [],
    });
    const u = userEvent.setup();
    render(<Usuarios />);
    await screen.findByText("Bia Lima");
    await u.click(within(linhaDe("Bia Lima")).getByRole("button", { name: /Desativar/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Você não pode desativar a si mesmo.");
  });
});
