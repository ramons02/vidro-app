import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import MarcaPendente from "@/components/offline/MarcaPendente";

describe("MarcaPendente", () => {
  it("mostra Aguardando sincronização quando há alteração na fila", () => {
    render(<MarcaPendente visivel />);
    expect(screen.getByText("Aguardando sincronização")).toBeInTheDocument();
  });

  it("não mostra nada quando o orçamento está sincronizado", () => {
    const { container } = render(<MarcaPendente visivel={false} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("na lista usa a variante de linha", () => {
    render(<MarcaPendente visivel variante="linha" />);
    expect(screen.getByText("Aguardando sincronização")).toHaveClass("orc-aguardando");
  });
});
