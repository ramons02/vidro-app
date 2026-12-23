import { describe, expect, it } from "vitest";
import { formatarDecimal, formatarMoeda } from "@/lib/decimal";

describe("formatação decimal", () => {
  it("exibe moeda com vírgula e milhar", () => {
    expect(formatarMoeda("1850.00")).toBe("R$ 1.850,00");
    expect(formatarMoeda("0.5")).toBe("R$ 0,50");
    expect(formatarMoeda("999999.99")).toBe("R$ 999.999,99");
    expect(formatarMoeda("abc")).toBe("abc");
  });

  it("completa ou corta casas sem passar por número", () => {
    expect(formatarDecimal("3", 1)).toBe("3,0");
    expect(formatarDecimal("1234567890123456789.1", 2)).toBe("1.234.567.890.123.456.789,10");
  });
});
