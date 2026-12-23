import { afterEach, describe, expect, it, vi } from "vitest";
import { recuperarSenha, redefinirSenha, validarLink } from "@/lib/auth/api";

function responder(status: number, corpo: unknown = {}) {
  return vi.spyOn(globalThis, "fetch").mockResolvedValue(
    new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } }),
  );
}

afterEach(() => vi.restoreAllMocks());

describe("cliente da API: recuperação de senha", () => {
  it("pedido com 200 devolve sempre a mesma mensagem, qualquer que seja o corpo", async () => {
    const f = responder(200, { mensagem: "texto qualquer do servidor" });
    const r = await recuperarSenha("a@b.com");
    expect(r).toEqual({
      ok: true,
      mensagem: "Se o e-mail estiver cadastrado, você receberá o link em instantes.",
    });
    const [url, init] = f.mock.calls[0];
    expect(url).toBe("/api/auth/recuperar-senha");
    expect(init?.cache).toBe("no-store");
    expect(JSON.parse(String(init?.body))).toEqual({ email: "a@b.com" });
  });

  it("pedido: 400 vira e-mail inválido e falha de rede vira aviso de conexão", async () => {
    responder(400);
    expect(await recuperarSenha("x")).toMatchObject({ ok: false, tipo: "email", mensagem: "Informe um e-mail válido." });
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("falhou"));
    expect(await recuperarSenha("a@b.com")).toMatchObject({
      tipo: "rede",
      mensagem: "Sem conexão. Conecte-se para recuperar a senha.",
    });
  });

  it("validar: 200 vale, 410 é link inválido", async () => {
    const f = responder(200, { dados: { valido: true } });
    expect(await validarLink("tok")).toEqual({ ok: true });
    expect(f.mock.calls[0][0]).toBe("/api/auth/redefinir-senha/validar");
    expect(JSON.parse(String(f.mock.calls[0][1]?.body))).toEqual({ token: "tok" });
    responder(410);
    expect(await validarLink("tok")).toMatchObject({
      tipo: "invalido",
      mensagem: "Este link não é mais válido. Peça um novo link.",
    });
  });

  it("redefinir: sucesso, 400 por campo, 410 e rede", async () => {
    const f = responder(200);
    expect(await redefinirSenha("tok", "novaSenha1", "novaSenha1")).toEqual({
      ok: true,
      mensagem: "Senha alterada com sucesso. Entre com a nova senha.",
    });
    expect(f.mock.calls[0][0]).toBe("/api/auth/redefinir-senha");
    expect(JSON.parse(String(f.mock.calls[0][1]?.body))).toEqual({
      token: "tok",
      senhaNova: "novaSenha1",
      confirmacao: "novaSenha1",
    });
    responder(400, {
      mensagem: "Corrija os campos indicados.",
      erros: [{ campo: "confirmacao", mensagem: "A confirmação deve ser igual à nova senha." }],
    });
    expect(await redefinirSenha("tok", "a", "b")).toMatchObject({
      tipo: "validacao",
      erros: [{ campo: "confirmacao", mensagem: "A confirmação deve ser igual à nova senha." }],
    });
    responder(410);
    expect(await redefinirSenha("tok", "a", "b")).toMatchObject({ tipo: "invalido" });
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("falhou"));
    expect(await redefinirSenha("tok", "a", "b")).toMatchObject({ tipo: "rede" });
  });
});
