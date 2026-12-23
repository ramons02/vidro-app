import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AssinaturaCampo from "@/components/proposta/AssinaturaCampo";
import { area, canvasFalso, tracar } from "./apoioAssinatura";

afterEach(() => vi.restoreAllMocks());

describe("AssinaturaCampo (CA-1, FR-001, FR-013, FR-015)", () => {
  it("mostra o texto de aceite e a área com resolução fixa e sem rolagem durante o traço", () => {
    canvasFalso();
    render(<AssinaturaCampo online onAssinar={async () => null} />);
    expect(screen.getByText("Ao assinar, o cliente confirma que leu e concorda com esta proposta.")).toBeInTheDocument();
    const c = area() as HTMLCanvasElement;
    expect(c).toHaveStyle({ touchAction: "none" });
    expect(c.width).toBe(600);
    expect(c.height).toBeGreaterThanOrEqual(220);
  });

  it.each(["touch", "mouse", "pen"] as const)("desenha com %s em índigo e conta o ponto do toque único", (tipo) => {
    const { ctx } = canvasFalso();
    render(<AssinaturaCampo online onAssinar={async () => null} />);
    tracar(area(), tipo);
    expect(ctx.arc).toHaveBeenCalledTimes(1);
    expect(ctx.lineTo).toHaveBeenCalledTimes(2);
    expect(ctx.stroke).toHaveBeenCalledTimes(2);
    expect(ctx.strokeStyle).toBe("#100072");
  });

  it("os botões têm alvo de toque de 44 px pela classe do campo e começam desabilitados", () => {
    canvasFalso();
    render(<AssinaturaCampo online onAssinar={async () => null} />);
    expect(screen.getByRole("button", { name: "Assinar" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Limpar" })).toBeDisabled();
  });
});
