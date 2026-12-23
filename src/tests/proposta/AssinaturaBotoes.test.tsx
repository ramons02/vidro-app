import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import AssinaturaCampo from "@/components/proposta/AssinaturaCampo";
import { area, canvasFalso, tracar } from "./apoioAssinatura";

afterEach(() => vi.restoreAllMocks());

describe("Assinar e Limpar (CA-2, CA-3, FR-002, FR-003)", () => {
  it("Assinar fica desabilitado com a área vazia e habilita ao desenhar", () => {
    canvasFalso();
    render(<AssinaturaCampo online onAssinar={async () => null} />);
    expect(screen.getByRole("button", { name: "Assinar" })).toBeDisabled();
    tracar();
    expect(screen.getByRole("button", { name: "Assinar" })).toBeEnabled();
  });

  it("Limpar apaga a área e desabilita Assinar de novo", async () => {
    const { ctx } = canvasFalso();
    render(<AssinaturaCampo online onAssinar={async () => null} />);
    tracar();
    await userEvent.click(screen.getByRole("button", { name: "Limpar" }));
    expect(ctx.clearRect).toHaveBeenCalledWith(0, 0, 600, expect.any(Number));
    expect(screen.getByRole("button", { name: "Assinar" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Limpar" })).toBeDisabled();
  });

  it("campo desabilitado não aceita traço", () => {
    const { ctx } = canvasFalso();
    render(<AssinaturaCampo online desabilitado motivo="Envie a proposta para colher a assinatura." onAssinar={async () => null} />);
    tracar(area());
    expect(ctx.arc).not.toHaveBeenCalled();
    expect(screen.getByText("Envie a proposta para colher a assinatura.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Assinar" })).toBeDisabled();
  });
});
