import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as sessao from "@/lib/auth/sessao";
import {
  criarUsuario,
  desativarUsuario,
  listarUsuarios,
  reativarUsuario,
  redefinirSenhaUsuario,
} from "@/lib/usuarios/api";

function responder(status: number, corpo: unknown) {
  return vi.spyOn(globalThis, "fetch").mockResolvedValue(
    new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } }),
  );
}

beforeEach(() => {
  vi.spyOn(sessao, "obterToken").mockReturnValue("jwt");
});
afterEach(() => vi.restoreAllMocks());

describe("cliente da API de usuários", () => {
  it("lista com o token, sem cache", async () => {
    const f = responder(200, { sucesso: true, mensagem: "Usuários listados.", dados: [] });
    const r = await listarUsuarios();
    expect(r).toMatchObject({ ok: true, dados: [] });
    const [url, init] = f.mock.calls[0];
    expect(url).toBe("/api/usuarios");
    expect(init?.cache).toBe("no-store");
    expect((init?.headers as Record<string, string>).Authorization).toBe("Bearer jwt");
  });

  it("cria com POST e devolve os erros por campo no 400", async () => {
    const f = responder(201, { sucesso: true, mensagem: "Administrador Bia criado.", dados: { id: 3 } });
    expect(await criarUsuario({ nome: "Bia", email: "b@x.com", senhaProvisoria: "Abcdef12" })).toMatchObject({
      ok: true,
      mensagem: "Administrador Bia criado.",
    });
    expect(f.mock.calls[0][1]?.method).toBe("POST");
    expect(JSON.parse(String(f.mock.calls[0][1]?.body))).toEqual({
      nome: "Bia",
      email: "b@x.com",
      senhaProvisoria: "Abcdef12",
    });
    responder(400, { mensagem: "Informe o nome.", erros: [{ campo: "nome", mensagem: "Informe o nome." }] });
    expect(await criarUsuario({ nome: "", email: "b@x.com", senhaProvisoria: "Abcdef12" })).toMatchObject({
      tipo: "validacao",
      erros: [{ campo: "nome", mensagem: "Informe o nome." }],
    });
    responder(422, { mensagem: "Já existe um usuário com esse e-mail." });
    expect(await criarUsuario({ nome: "B", email: "b@x.com", senhaProvisoria: "Abcdef12" })).toMatchObject({
      tipo: "recusada",
      mensagem: "Já existe um usuário com esse e-mail.",
    });
  });

  it("redefinir, desativar e reativar usam as rotas certas", async () => {
    const f = responder(200, { mensagem: "ok", dados: { senhaProvisoria: "Ab3dEf7hJk" } });
    expect(await redefinirSenhaUsuario(7)).toMatchObject({ ok: true, dados: { senhaProvisoria: "Ab3dEf7hJk" } });
    expect(f.mock.calls[0][0]).toBe("/api/usuarios/7/redefinir-senha");
    f.mockClear();
    f.mockImplementation(async () => new Response(JSON.stringify({ mensagem: "ok", dados: { id: 7 } }), { status: 200 }));
    await desativarUsuario(7);
    expect(f.mock.calls[0][0]).toBe("/api/usuarios/7/desativar");
    await reativarUsuario(7);
    expect(f.mock.calls[1][0]).toBe("/api/usuarios/7/reativar");
  });

  it("422 do próprio usuário, 401 e falha de rede", async () => {
    responder(422, { mensagem: "Você não pode desativar a si mesmo." });
    expect(await desativarUsuario(1)).toMatchObject({ tipo: "recusada", mensagem: "Você não pode desativar a si mesmo." });
    responder(401, {});
    expect(await listarUsuarios()).toMatchObject({ tipo: "sessao", mensagem: "Sessão expirada. Entre novamente." });
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("falhou"));
    expect(await listarUsuarios()).toMatchObject({
      tipo: "rede",
      mensagem: "Sem conexão. A gestão de usuários exige conexão.",
    });
  });

  it("sem token na memória conta como sessão expirada, sem chamar a rede", async () => {
    vi.spyOn(sessao, "obterToken").mockReturnValue(null);
    const f = vi.spyOn(globalThis, "fetch");
    expect(await listarUsuarios()).toMatchObject({ tipo: "sessao" });
    expect(f).not.toHaveBeenCalled();
  });
});
