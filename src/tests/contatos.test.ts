import { afterEach, describe, expect, it, vi } from "vitest";
import { formatarTelefone, lerContatos, linkWhatsapp, temContato } from "@/config/contatos";

afterEach(() => vi.restoreAllMocks());

describe("contatos do site (HU-24)", () => {
  it("sem variáveis, não há contato nem link de WhatsApp", () => {
    const c = lerContatos({});
    expect(c).toEqual({});
    expect(temContato(c)).toBe(false);
    expect(linkWhatsapp(c)).toBeNull();
  });

  it("aceita valores válidos e formata telefones", () => {
    const c = lerContatos({
      SITE_WHATSAPP: "31900000000",
      SITE_TELEFONE: "3133334444",
      SITE_EMAIL: "contato@exemplo.com.br",
      SITE_ENDERECO: "Rua Exemplo, 123, Bairro Exemplo, Cidade Exemplo",
      SITE_INSTAGRAM: "https://www.instagram.com/exemplo",
      SITE_FACEBOOK: "https://www.facebook.com/exemplo",
    });
    expect(c.whatsapp).toBe("31900000000");
    expect(c.telefone).toBe("3133334444");
    expect(c.email).toBe("contato@exemplo.com.br");
    expect(c.endereco).toBe("Rua Exemplo, 123, Bairro Exemplo, Cidade Exemplo");
    expect(c.instagram).toBe("https://www.instagram.com/exemplo");
    expect(c.facebook).toBe("https://www.facebook.com/exemplo");
    expect(temContato(c)).toBe(true);
    expect(formatarTelefone("31900000000")).toBe("(31) 90000-0000");
    expect(formatarTelefone("3133334444")).toBe("(31) 3333-4444");
  });

  it("aceita máscara com parênteses, espaço e hífen e guarda só os dígitos", () => {
    expect(lerContatos({ SITE_WHATSAPP: "(31) 90000-0000" }).whatsapp).toBe("31900000000");
  });

  it("descarta inválidos e registra só o nome da variável", () => {
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    const c = lerContatos({
      SITE_WHATSAPP: "3190000abcd",
      SITE_TELEFONE: "123",
      SITE_EMAIL: "sem-arroba",
      SITE_ENDERECO: "x".repeat(201),
      SITE_INSTAGRAM: "http://inseguro.exemplo/x",
      SITE_FACEBOOK: "nao e url",
    });
    expect(c).toEqual({});
    const registrado = aviso.mock.calls.flat().join(" ");
    for (const nome of ["SITE_WHATSAPP", "SITE_TELEFONE", "SITE_EMAIL", "SITE_ENDERECO", "SITE_INSTAGRAM", "SITE_FACEBOOK"]) {
      expect(registrado).toContain(nome);
    }
    for (const valor of ["3190000abcd", "sem-arroba", "inseguro.exemplo", "nao e url"]) {
      expect(registrado).not.toContain(valor);
    }
  });

  it("valor vazio ou só espaços é ausente, sem log", () => {
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(lerContatos({ SITE_EMAIL: "  ", SITE_WHATSAPP: "" })).toEqual({});
    expect(aviso).not.toHaveBeenCalled();
  });

  it("monta o link do WhatsApp com a mensagem pronta", () => {
    expect(linkWhatsapp({ whatsapp: "31900000000" })).toBe(
      "https://wa.me/5531900000000?text=Ol%C3%A1%2C%20gostaria%20de%20pedir%20um%20or%C3%A7amento.",
    );
  });

  it("temContato é verdadeiro com ao menos um campo", () => {
    expect(temContato({ endereco: "Rua Exemplo, 1" })).toBe(true);
  });
});
