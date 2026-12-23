import { afterEach, describe, expect, it, vi } from "vitest";
import { login, trocarSenha } from "@/lib/auth/api";

function responder(status: number, corpo: unknown) {
  return vi.spyOn(globalThis, "fetch").mockResolvedValue(
    new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } }),
  );
}

afterEach(() => vi.restoreAllMocks());

describe("cliente da API: troca de senha", () => {
  it("envia a troca com o token restrito, sem cache", async () => {
    const f = responder(200, {
      sucesso: true,
      dados: { tokenAcesso: "t", expiraEm: "x", senhaProvisoria: false, usuario: {} },
    });
    const r = await trocarSenha("restrito", "novaSenha1", "novaSenha1");
    expect(r.ok).toBe(true);
    const [url, init] = f.mock.calls[0];
    expect(url).toBe("/api/auth/trocar-senha");
    expect(init?.cache).toBe("no-store");
    expect((init?.headers as Record<string, string>).Authorization).toBe("Bearer restrito");
    expect(JSON.parse(String(init?.body))).toEqual({
      senhaNova: "novaSenha1",
      confirmacao: "novaSenha1",
    });
  });

  it("traduz 400 com erros por campo, 401, 403, 422 e rede", async () => {
    responder(400, {
      mensagem: "Corrija os campos indicados.",
      erros: [{ campo: "senhaNova", mensagem: "A senha deve ter pelo menos 8 caracteres." }],
    });
    expect(await trocarSenha("t", "a", "a")).toMatchObject({
      tipo: "validacao",
      erros: [{ campo: "senhaNova", mensagem: "A senha deve ter pelo menos 8 caracteres." }],
    });
    responder(401, {});
    expect(await trocarSenha("t", "a", "a")).toMatchObject({
      tipo: "sessao",
      mensagem: "Sessão expirada. Entre novamente.",
    });
    responder(422, { mensagem: "Esta conta não está aguardando a troca de senha." });
    expect(await trocarSenha("t", "a", "a")).toMatchObject({
      tipo: "recusada",
      mensagem: "Esta conta não está aguardando a troca de senha.",
    });
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("falhou"));
    expect(await trocarSenha("t", "a", "a")).toMatchObject({
      tipo: "rede",
      mensagem: "Sem conexão. Conecte-se para salvar a senha.",
    });
  });

  it("login com provisória vencida mostra a mensagem do servidor", async () => {
    responder(403, {
      mensagem: "Senha provisória vencida. Peça a um administrador para redefinir a senha.",
    });
    expect(await login("a@b.com", "s", false)).toMatchObject({
      tipo: "vencida",
      mensagem: "Senha provisória vencida. Peça a um administrador para redefinir a senha.",
    });
  });
});
