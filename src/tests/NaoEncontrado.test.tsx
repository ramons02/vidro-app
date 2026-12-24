import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import NaoEncontrado from "@/app/not-found";

describe("404 (HU-24)", () => {
  it("fala português e leva de volta ao site", () => {
    render(<NaoEncontrado />);
    expect(screen.getByRole("heading", { level: 1, name: "Página não encontrada" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voltar ao site" })).toHaveAttribute("href", "/");
  });
});
