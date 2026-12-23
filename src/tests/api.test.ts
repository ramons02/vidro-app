import { afterEach, describe, expect, it, vi } from "vitest";
import { login, minutosRestantes, renovar, sair } from "@/lib/auth/api";

function responder(status: number, corpo: unknown) {
  return vi.spyOn(globalThis, "fetch").mockResolvedValue(
    new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } }),
  );
}

afterEach(() => vi.restoreAllMocks());

describe("cliente da API de autenticação", () => {
  it("envia o login para /api/auth/login com cookies da mesma origem", async () => {
    const f = responder(401, { sucesso: false, mensagem: "x" });
    const r = await login("a@b.com", "s", true);
    expect(r).toMatchObject({ ok: false, tipo: "credencial", mensagem: "E-mail ou senha inválidos." });
    const [url, init] = f.mock.calls[0];
    expect(url).toBe("/api/auth/login");
    expect(init?.credentials).toBe("same-origin");
    expect(JSON.parse(String(init?.body))).toEqual({ email: "a@b.com", senha: "s", manterConectado: true });
  });

  it("traduz 400, 403 e 429", async () => {
    responder(400, {});
    expect(await login("a", "s", false)).toMatchObject({ tipo: "email", mensagem: "Informe um e-mail válido." });
    responder(403, {});
    expect(await login("a@b.com", "s", false)).toMatchObject({
      tipo: "desativado",
      mensagem: "Usuário desativado. Fale com um administrador.",
    });
    responder(429, { dados: { bloqueadoAte: new Date(Date.now() + 10 * 60000 - 1000).toISOString() } });
    expect(await login("a@b.com", "s", false)).toMatchObject({
      tipo: "bloqueado",
      mensagem: "Muitas tentativas. Tente novamente em 10 minutos.",
    });
  });

  it("falha de rede vira aviso de conexão", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("falhou"));
    expect(await login("a@b.com", "s", false)).toMatchObject({
      tipo: "rede",
      mensagem: "Sem conexão. Conecte-se para entrar.",
    });
    expect(await sair("t")).toEqual({ ok: false, rede: true });
  });

  it("renovar trata 401 como sessão expirada e sair usa o token no cabeçalho", async () => {
    responder(401, {});
    expect(await renovar()).toMatchObject({ ok: false, tipo: "sessao" });
    vi.restoreAllMocks();
    const f = responder(200, {});
    expect(await sair("abc")).toEqual({ ok: true, rede: false });
    expect(f.mock.calls[0][0]).toBe("/api/auth/sair");
    expect((f.mock.calls[0][1]?.headers as Record<string, string>).Authorization).toBe("Bearer abc");
  });

  it("calcula minutos restantes com mínimo de 1", () => {
    const agora = Date.now();
    expect(minutosRestantes(new Date(agora + 1000).toISOString(), agora)).toBe(1);
    expect(minutosRestantes(new Date(agora + 15 * 60000).toISOString(), agora)).toBe(15);
  });
});
