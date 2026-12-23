import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import Checklist from "@/components/relatorio/Checklist";
import { INSTALADOR, lista } from "./apoio";

describe("Checklist (CA-2, FR-003)", () => {
  it("mostra o contador e risca o texto das etapas concluídas", () => {
    const l = lista("INSTALADOR", INSTALADOR, 11, 3);
    render(<Checklist titulo={l.titulo} etapas={l.etapas} concluidas={3} total={7} onMarcar={() => {}} />);
    expect(screen.getByText("3 de 7 concluídos")).toBeInTheDocument();
    expect(screen.getAllByRole("checkbox")).toHaveLength(7);
    expect(screen.getByText(INSTALADOR[0])).toHaveClass("checklist-texto");
    expect(screen.getByText(INSTALADOR[0]).closest("label")).toHaveClass("feito");
    expect(screen.getByText(INSTALADOR[6]).closest("label")).not.toHaveClass("feito");
  });

  it("chama onMarcar com o id e o novo estado", async () => {
    const l = lista("INSTALADOR", INSTALADOR, 11, 1);
    const onMarcar = vi.fn();
    render(<Checklist titulo={l.titulo} etapas={l.etapas} concluidas={1} total={7} onMarcar={onMarcar} />);
    await userEvent.click(screen.getByRole("checkbox", { name: INSTALADOR[1] }));
    await userEvent.click(screen.getByRole("checkbox", { name: INSTALADOR[0] }));
    expect(onMarcar).toHaveBeenNthCalledWith(1, 12, true);
    expect(onMarcar).toHaveBeenNthCalledWith(2, 11, false);
  });

  it("somente leitura desabilita as caixas", () => {
    const l = lista("INSTALADOR", INSTALADOR, 11, 7);
    render(<Checklist titulo={l.titulo} etapas={l.etapas} concluidas={7} total={7} somenteLeitura onMarcar={() => {}} />);
    for (const c of screen.getAllByRole("checkbox")) expect(c).toBeDisabled();
  });
});
