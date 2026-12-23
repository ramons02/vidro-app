import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import CartaoTipologia from "@/components/tipologias/CartaoTipologia";
import { tip } from "./apoio";

describe("CartaoTipologia", () => {
  it("mostra desenho, nome e categoria, sem etiqueta na biblioteca", () => {
    const { container } = render(
      <CartaoTipologia tipologia={tip(9, "Janela 2 folhas", { categoria: "ALUMINIO" })} onUsar={() => {}} />,
    );
    expect(container.querySelector("svg")).not.toBeNull();
    expect(screen.getByText("Janela 2 folhas")).toBeInTheDocument();
    expect(screen.getByText("Alumínio")).toBeInTheDocument();
    expect(screen.queryByText("Minha")).toBeNull();
  });

  it("mostra a etiqueta Minha nas próprias", () => {
    render(<CartaoTipologia tipologia={tip(20, "Veneziana", { propria: true })} onUsar={() => {}} />);
    expect(screen.getByText("Minha")).toBeInTheDocument();
  });

  it("chama Usar com o id", async () => {
    const onUsar = vi.fn();
    render(<CartaoTipologia tipologia={tip(7, "Espelho")} onUsar={onUsar} />);
    await userEvent.click(screen.getByRole("button", { name: "Usar" }));
    expect(onUsar).toHaveBeenCalledWith(7);
  });
});
