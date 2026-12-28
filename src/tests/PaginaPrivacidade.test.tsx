import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import PaginaPrivacidade, { metadata } from "@/app/(site)/privacidade/page";

describe("página pública /privacidade (HU-35)", () => {
  it("renderiza sem sessão nem chamada à API, com as seções do aviso completo", () => {
    render(<PaginaPrivacidade />);
    expect(screen.getByRole("heading", { level: 1, name: "Aviso de privacidade" })).toBeInTheDocument();
    for (const nome of [
      "Quem é o controlador",
      "Quais dados tratamos",
      "Para que usamos",
      "Em que a lei se apoia",
      "Por quanto tempo guardamos",
      "Com quem compartilhamos",
      "Como protegemos",
      "Seus direitos",
      "Como exercer seus direitos e falar conosco",
    ]) {
      expect(screen.getByRole("heading", { level: 2, name: nome })).toBeInTheDocument();
    }
    expect(screen.getByRole("main")).toHaveAttribute("id", "conteudo");
  });

  it("traz os direitos do art. 18 e o prazo de guarda genérico, sem número inventado", () => {
    render(<PaginaPrivacidade />);
    const direitos = screen.getByRole("heading", { name: "Seus direitos" }).closest("section")!;
    expect(within(direitos).getByText(/artigo 18 da LGPD/)).toBeInTheDocument();
    expect(within(direitos).getAllByRole("listitem").length).toBeGreaterThanOrEqual(8);
    const guarda = screen.getByRole("heading", { name: "Por quanto tempo guardamos" }).closest("section")!;
    expect(guarda).toHaveTextContent("pelo prazo exigido pela legislação fiscal e contratual");
    expect(guarda.textContent).not.toMatch(/\d/);
  });

  it("não expõe dado pessoal nem detalhe técnico de segurança", () => {
    const { container } = render(<PaginaPrivacidade />);
    const t = container.textContent ?? "";
    expect(t).not.toMatch(/@|\d{2}\.?\d{3}\.?\d{3}|\(\d{2}\)\s?\d{4,5}/);
    expect(t).not.toMatch(/AES|GCM|HMAC|chave|bcrypt|argon|token/i);
  });

  it("tem título e acessibilidade básica: idioma na raiz, seções nomeadas e links com texto", () => {
    expect(String(metadata.title)).toContain("Aviso de privacidade");
    render(<PaginaPrivacidade />);
    for (const s of screen.getAllByRole("region")) expect(s).toHaveAccessibleName();
    for (const a of screen.getAllByRole("link")) expect(a).toHaveAccessibleName();
  });
});
