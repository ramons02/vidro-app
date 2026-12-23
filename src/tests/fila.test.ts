import { beforeEach, describe, expect, it } from "vitest";
import {
  enfileirar,
  esperaDaTentativa,
  lerOperacao,
  listarFila,
  marcarComErro,
  marcarEnviando,
  prontasParaEnvio,
  registrarFalha,
  removerOperacao,
} from "@/lib/offline/fila";

const T = (n: number) => `2026-12-23T10:0${n}:00-03:00`;
const base = { idLocal: "r1", dados: { a: 1 }, versaoBase: null, editadoEm: T(0) };

beforeEach(() => undefined);

describe("fila de operações", () => {
  it("guarda chave única, tipo, dados, horário da edição, versão-base e tentativas (FR-008)", () => {
    const op = enfileirar({ ...base, tipo: "CRIAR_ORCAMENTO" });
    expect(op.chave).toMatch(/^[0-9a-f-]{36}$/);
    expect(lerOperacao(op.chave)).toMatchObject({ tipo: "CRIAR_ORCAMENTO", dados: { a: 1 }, versaoBase: null, tentativas: 0, situacao: "PENDENTE" });
  });

  it("mantém a ordem pelo horário da edição e, em empate, pela entrada", () => {
    enfileirar({ ...base, idLocal: "b", tipo: "CRIAR_ORCAMENTO", editadoEm: T(2) });
    enfileirar({ ...base, idLocal: "a", tipo: "CRIAR_ORCAMENTO", editadoEm: T(1) });
    enfileirar({ ...base, idLocal: "c", tipo: "CRIAR_CLIENTE", editadoEm: T(1) });
    expect(listarFila().map((o) => o.idLocal)).toEqual(["a", "c", "b"]);
  });

  it("funde as edições do mesmo rascunho ainda não enviadas, mantendo a chave", () => {
    const a = enfileirar({ ...base, tipo: "CRIAR_ORCAMENTO" });
    const b = enfileirar({ ...base, tipo: "CRIAR_ORCAMENTO", dados: { a: 2 }, editadoEm: T(3) });
    expect(b.chave).toBe(a.chave);
    expect(listarFila()).toHaveLength(1);
    expect(listarFila()[0]).toMatchObject({ dados: { a: 2 }, editadoEm: T(3), versaoBase: null });
  });

  it("não funde com operação que já saiu para o servidor: ela pode ter sido aplicada", () => {
    const a = enfileirar({ ...base, tipo: "CRIAR_ORCAMENTO" });
    marcarEnviando([a.chave]);
    registrarFalha([a.chave]);
    const b = enfileirar({ ...base, tipo: "EDITAR_ORCAMENTO", dados: { a: 2 }, editadoEm: T(3), versaoBase: 1 });
    expect(b.chave).not.toBe(a.chave);
    expect(listarFila()).toHaveLength(2);
  });

  it("cadastro de cliente repetido para o mesmo idLocal não duplica", () => {
    const a = enfileirar({ ...base, idLocal: "c1", tipo: "CRIAR_CLIENTE" });
    expect(enfileirar({ ...base, idLocal: "c1", tipo: "CRIAR_CLIENTE" }).chave).toBe(a.chave);
  });

  it("repetição com espera crescente de 30 s até 5 min (FR-016)", () => {
    expect([1, 2, 3, 4, 5, 6, 9].map(esperaDaTentativa)).toEqual([30_000, 60_000, 120_000, 240_000, 300_000, 300_000, 300_000]);
    const op = enfileirar({ ...base, tipo: "CRIAR_ORCAMENTO" });
    const agora = Date.parse("2026-12-23T10:00:00Z");
    registrarFalha([op.chave], agora);
    expect(lerOperacao(op.chave)).toMatchObject({ tentativas: 1, situacao: "PENDENTE", proximaTentativa: new Date(agora + 30_000).toISOString() });
    expect(prontasParaEnvio(agora + 10_000)).toHaveLength(0);
    expect(prontasParaEnvio(agora + 31_000)).toHaveLength(1);
    registrarFalha([op.chave], agora + 31_000);
    expect(lerOperacao(op.chave)?.tentativas).toBe(2);
  });

  it("erro de validação marca Com erro, mantém os dados e sai do envio automático", () => {
    const op = enfileirar({ ...base, tipo: "CRIAR_ORCAMENTO" });
    marcarComErro(op.chave, "Informe a descrição.");
    expect(lerOperacao(op.chave)).toMatchObject({ situacao: "COM_ERRO", mensagem: "Informe a descrição.", dados: { a: 1 } });
    expect(prontasParaEnvio()).toHaveLength(0);
  });

  it("nova edição de uma operação Com erro volta a pendente com a tentativa zerada", () => {
    const op = enfileirar({ ...base, tipo: "CRIAR_ORCAMENTO" });
    marcarComErro(op.chave, "x");
    enfileirar({ ...base, tipo: "CRIAR_ORCAMENTO", dados: { a: 9 }, editadoEm: T(4) });
    expect(lerOperacao(op.chave)).toMatchObject({ situacao: "PENDENTE", tentativas: 0, dados: { a: 9 } });
    expect(lerOperacao(op.chave)?.mensagem).toBeUndefined();
  });

  it("remove depois de aplicada", () => {
    const op = enfileirar({ ...base, tipo: "CRIAR_ORCAMENTO" });
    removerOperacao(op.chave);
    expect(listarFila()).toHaveLength(0);
  });
});
