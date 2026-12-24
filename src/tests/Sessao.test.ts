import { beforeEach, describe, expect, it, vi } from "vitest";
import * as api from "@/lib/auth/api";
import { iniciarSessao, obterToken, reiniciarParaTeste, sair } from "@/lib/auth/sessao";

const dto: api.LoginDTO = {
  tokenAcesso: "jwt",
  expiraEm: new Date(Date.now() + 15 * 60000).toISOString(),
  senhaProvisoria: false,
  usuario: { id: 1, nome: "Ana", email: "ana@exemplo.com.br", perfil: "ADMIN" },
};

beforeEach(() => {
  vi.restoreAllMocks();
  reiniciarParaTeste();
});

describe("sessão", () => {
  it("mantém o token só em memória e o perfil no armazenamento local", () => {
    iniciarSessao(dto);
    expect(obterToken()).toBe("jwt");
    expect(window.localStorage.getItem("av_perfil")).toContain("Ana");
    // HU-32, FR-016: o e-mail não fica no aparelho.
    expect(window.localStorage.getItem("av_perfil")).not.toContain("ana@exemplo.com.br");
    expect(JSON.stringify(window.localStorage)).not.toContain("jwt");
  });

  it("sair online revoga no servidor e limpa o aparelho", async () => {
    const espiao = vi.spyOn(api, "sair").mockResolvedValue({ ok: true, rede: false });
    iniciarSessao(dto);
    expect(await sair()).toEqual({ adiada: false });
    expect(espiao).toHaveBeenCalledWith("jwt");
    expect(obterToken()).toBeNull();
    expect(window.localStorage.getItem("av_perfil")).toBeNull();
    expect(window.localStorage.getItem("av_saida_pendente")).toBeNull();
  });

  it("sair sem conexão limpa o aparelho e adia a revogação", async () => {
    vi.spyOn(api, "sair").mockResolvedValue({ ok: false, rede: true });
    iniciarSessao(dto);
    expect(await sair()).toEqual({ adiada: true });
    expect(obterToken()).toBeNull();
    expect(window.localStorage.getItem("av_perfil")).toBeNull();
    expect(window.localStorage.getItem("av_saida_pendente")).toBe("1");
  });
});
