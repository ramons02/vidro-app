import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Calculadora from "@/components/calculadora/Calculadora";
import * as sessao from "@/lib/auth/sessao";
import { servidorMateriais } from "./apoio";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

beforeEach(() => vi.spyOn(sessao, "obterToken").mockReturnValue("jwt"));
afterEach(() => vi.restoreAllMocks());

describe("atualização imediata", () => {
  it("qualquer campo alterado recalcula sem chamada de rede e nada é gravado", async () => {
    const f = servidorMateriais();
    render(<Calculadora />);
    await screen.findByRole("option", { name: "Temperado incolor 8mm" });
    const chamadas = f.mock.calls.length;
    const antes = JSON.stringify({ ...window.localStorage });
    const total = () => screen.getByText("Área total").closest(".total") as HTMLElement;

    await userEvent.type(screen.getByLabelText("Largura (cm)"), "100");
    await userEvent.type(screen.getByLabelText("Altura (cm)"), "100");
    expect(total()).toHaveTextContent("1,00 m²");
    await userEvent.clear(screen.getByLabelText("Qtd"));
    await userEvent.type(screen.getByLabelText("Qtd"), "3");
    expect(total()).toHaveTextContent("3,00 m²");
    await userEvent.selectOptions(screen.getByLabelText("Vidro"), "Espelho 4mm");
    expect(total()).toHaveTextContent("R$ 1.350,00");
    await userEvent.selectOptions(screen.getByLabelText("Vidro"), "Comum incolor 4mm");
    expect(total()).toHaveTextContent("R$ 450,00");
    // Trocar o vidro mantém as medidas.
    expect(screen.getByLabelText("Largura (cm)")).toHaveValue("100,0");

    expect(f.mock.calls.length).toBe(chamadas);
    expect(JSON.stringify({ ...window.localStorage })).toBe(antes);
  });

  it("ao sair da tela e voltar os campos recomeçam vazios", async () => {
    servidorMateriais();
    const { unmount } = render(<Calculadora />);
    await screen.findByRole("option", { name: "Temperado incolor 8mm" });
    await userEvent.type(screen.getByLabelText("Largura (cm)"), "100");
    unmount();
    render(<Calculadora />);
    await screen.findByRole("option", { name: "Temperado incolor 8mm" });
    expect(screen.getByLabelText("Largura (cm)")).toHaveValue("");
  });
});
