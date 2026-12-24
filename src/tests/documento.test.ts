import { describe, expect, it } from "vitest";
import {
  documentoParaEnvio,
  documentoValido,
  formatarDocumento,
  mascararDocumento,
  normalizarDocumento,
  tipoDoDocumento,
} from "@/lib/clientes/documento";

// Mesmos vetores de `DocumentoFiscalTest` na API (HU-30, SC-001).
describe("documento fiscal", () => {
  it.each([
    ["52998224725", "CPF"],
    ["529.982.247-25", "CPF"],
    ["11222333000181", "CNPJ"],
    ["11.222.333/0001-81", "CNPJ"],
    ["12345678000195", "CNPJ"],
    ["12ABC34501DE35", "CNPJ"],
    ["12abc34501de35", "CNPJ"],
    ["12.ABC.345/01DE-35", "CNPJ"],
  ])("aceita %s", (texto, tipo) => {
    expect(tipoDoDocumento(texto)).toBe(tipo);
    expect(documentoValido(texto)).toBe(true);
  });

  it.each([
    "52998224724",
    "11222333000182",
    "12ABC34501DE36",
    "11111111111",
    "00000000000",
    "11111111111111",
    "AAAAAAAAAAAAAA",
    "12ABC34501DEAB",
    "1234567890",
    "123456789012",
    "123456789012345",
    "abc",
  ])("recusa %s", (texto) => {
    expect(tipoDoDocumento(texto)).toBeNull();
    expect(documentoValido(texto)).toBe(false);
  });

  it("normaliza pontuação e caixa", () => {
    expect(normalizarDocumento(" 12.abc.345/01de-35 ")).toBe("12ABC34501DE35");
    expect(documentoParaEnvio("")).toBeNull();
    expect(documentoParaEnvio("529.982.247-25")).toBe("52998224725");
  });

  it("formata e mascara", () => {
    expect(formatarDocumento("52998224725")).toBe("529.982.247-25");
    expect(formatarDocumento("12ABC34501DE35")).toBe("12.ABC.345/01DE-35");
    expect(mascararDocumento("52998224725")).toBe("***.***.247-25");
    expect(mascararDocumento("11222333000181")).toBe("**.***.***/0001-81");
    expect(mascararDocumento("")).toBe("");
  });
});
