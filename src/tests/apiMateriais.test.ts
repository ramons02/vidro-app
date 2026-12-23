import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as sessao from "@/lib/auth/sessao";
import {
  criarMaterial,
  editarMaterial,
  inativarMaterial,
  listarMateriais,
  removerMaterial,
  unidadesDa,
} from "@/lib/materiais/api";

function responder(status: number, corpo: unknown) {
  return vi.spyOn(globalThis, "fetch").mockResolvedValue(
    new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } }),
  );
}

const DADOS = { nome: " Roldana ", categoria: "FERRAGEM" as const, unidade: "UN" as const, preco: "28.00" };

beforeEach(() => {
  vi.spyOn(sessao, "obterToken").mockReturnValue("jwt");
});
afterEach(() => vi.restoreAllMocks());

describe("cliente da API de materiais", () => {
  it("lista com inativos, token e sem cache", async () => {
    const f = responder(200, { sucesso: true, mensagem: "ok", dados: [] });
    expect(await listarMateriais()).toMatchObject({ ok: true, dados: [] });
    expect(f.mock.calls[0][0]).toBe("/api/materiais?incluirInativos=true");
    expect(f.mock.calls[0][1]?.cache).toBe("no-store");
  });

  it("envia o preço como texto decimal, nunca como número", async () => {
    const f = responder(201, { sucesso: true, mensagem: "Material cadastrado.", dados: { id: 1 } });
    await criarMaterial(DADOS);
    expect(f.mock.calls[0][1]?.method).toBe("POST");
    const corpo = String(f.mock.calls[0][1]?.body);
    expect(corpo).toContain('"preco":"28.00"');
    expect(JSON.parse(corpo)).toEqual({ nome: "Roldana", categoria: "FERRAGEM", unidade: "UN", preco: "28.00" });
  });

  it("edita com PUT e devolve nome repetido como recusa (422)", async () => {
    const f = responder(422, { sucesso: false, mensagem: "Já existe um material com esse nome, talvez inativo." });
    const r = await editarMaterial(3, DADOS);
    expect(f.mock.calls[0][0]).toBe("/api/materiais/3");
    expect(r).toMatchObject({ ok: false, tipo: "recusada", mensagem: "Já existe um material com esse nome, talvez inativo." });
  });

  it("remover em uso devolve conflito com podeInativar; sucesso aceita dados nulos", async () => {
    responder(409, { sucesso: false, mensagem: "Este material está em uso...", dados: { podeInativar: true } });
    expect(await removerMaterial(2)).toMatchObject({ ok: false, tipo: "conflito", dados: { podeInativar: true } });
    responder(200, { sucesso: true, mensagem: "Material removido.", dados: null });
    expect(await removerMaterial(2)).toMatchObject({ ok: true });
  });

  it("inativa por POST e trata rede e sessão", async () => {
    const f = responder(200, { sucesso: true, mensagem: "Material inativado.", dados: { id: 1 } });
    await inativarMaterial(1);
    expect(f.mock.calls[0][0]).toBe("/api/materiais/1/inativar");
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("x"));
    expect(await inativarMaterial(1)).toMatchObject({
      ok: false,
      tipo: "rede",
      mensagem: "Sem conexão. Conecte-se para alterar materiais.",
    });
    responder(401, {});
    expect(await listarMateriais()).toMatchObject({ ok: false, tipo: "sessao" });
  });

  it("vidro usa só m²; as demais usam un, kit ou barra", () => {
    expect(unidadesDa("VIDRO")).toEqual(["M2"]);
    expect(unidadesDa("PERFIL")).toEqual(["UN", "KIT", "BARRA"]);
  });
});
