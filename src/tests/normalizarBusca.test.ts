import { describe, expect, it } from "vitest";
import { filtrarClientes, normalizarBusca, ordenarPorNome } from "@/lib/clientes/normalizarBusca";
import {
  formatarTelefone,
  linkWhatsapp,
  mascararTelefone,
  somenteDigitos,
  telefoneValido,
} from "@/lib/clientes/telefone";

const CLIENTES = [
  { nome: "João Batista", telefone: "31988221010" },
  { nome: "Maria Exemplo", telefone: "3133221010" },
  { nome: "Álvaro Sem Fone", telefone: null },
  { nome: "joana d'arc", telefone: "11977776666" },
];

describe("normalizarBusca", () => {
  it("tira acento, caixa e espaços das pontas", () => {
    expect(normalizarBusca("  JOÃO   Batista ")).toBe("joao batista");
    expect(normalizarBusca("Álvaro")).toBe("alvaro");
  });
});

describe("filtrarClientes", () => {
  it("acha por parte do nome sem acento nem caixa", () => {
    expect(filtrarClientes(CLIENTES, "joao").map((c) => c.nome)).toEqual(["João Batista"]);
    expect(filtrarClientes(CLIENTES, " ALVARO ").map((c) => c.nome)).toEqual(["Álvaro Sem Fone"]);
    expect(filtrarClientes(CLIENTES, "JOA")).toHaveLength(2);
  });

  it("busca só com números procura no telefone, ignorando a máscara", () => {
    expect(filtrarClientes(CLIENTES, "98822").map((c) => c.nome)).toEqual(["João Batista"]);
    expect(filtrarClientes(CLIENTES, "(31) 98822-1010").map((c) => c.nome)).toEqual(["João Batista"]);
    expect(filtrarClientes(CLIENTES, "3221010").map((c) => c.nome)).toEqual(["Maria Exemplo"]);
  });

  it("busca vazia devolve tudo e sem resultado devolve vazio", () => {
    expect(filtrarClientes(CLIENTES, "   ")).toHaveLength(4);
    expect(filtrarClientes(CLIENTES, "zzz")).toEqual([]);
  });
});

describe("ordenarPorNome", () => {
  it("ordena sem acento nem caixa", () => {
    const r = ordenarPorNome([{ nome: "Zélia" }, { nome: "álvaro" }, { nome: "Bia" }]);
    expect(r.map((c) => c.nome)).toEqual(["álvaro", "Bia", "Zélia"]);
  });
});

describe("telefone", () => {
  it("guarda só os dígitos e valida 10 ou 11", () => {
    expect(somenteDigitos("(31) 98822-1010")).toBe("31988221010");
    expect(telefoneValido("")).toBe(true);
    expect(telefoneValido("(31) 98822-1010")).toBe(true);
    expect(telefoneValido("3133221010")).toBe(true);
    expect(telefoneValido("319882210")).toBe(false);
    expect(telefoneValido("319882210101")).toBe(false);
  });

  it("formata e mascara durante a digitação", () => {
    expect(formatarTelefone("31988221010")).toBe("(31) 98822-1010");
    expect(formatarTelefone("3133221010")).toBe("(31) 3322-1010");
    expect(formatarTelefone(null)).toBe("");
    expect(mascararTelefone("31988221010")).toBe("(31) 98822-1010");
    expect(mascararTelefone("3198")).toBe("(31) 98");
    expect(mascararTelefone("")).toBe("");
    expect(mascararTelefone("319882210101234")).toBe("(31) 98822-1010");
  });

  it("monta o endereço do WhatsApp só com telefone válido", () => {
    expect(linkWhatsapp("31988221010")).toBe("https://wa.me/5531988221010");
    expect(linkWhatsapp(null)).toBeNull();
    expect(linkWhatsapp("123")).toBeNull();
  });
});
