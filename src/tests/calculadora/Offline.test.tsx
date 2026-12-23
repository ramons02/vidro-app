import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Calculadora from "@/components/calculadora/Calculadora";
import * as sessao from "@/lib/auth/sessao";
import { formatarDataLocal } from "@/lib/calculadora/vidros";
import { MATERIAIS, servidorMateriais } from "./apoio";

const mocks = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));


beforeEach(() => {
  mocks.push.mockReset();
  vi.spyOn(sessao, "obterToken").mockReturnValue("jwt");
});
afterEach(() => vi.restoreAllMocks());

const ISO = "2026-12-01T12:00:00.000Z";

describe("calculadora sem conexão", () => {
  it("calcula com a lista guardada e avisa a data dos preços", async () => {
    window.localStorage.setItem("vidro-offline:materiais", JSON.stringify({ materiais: MATERIAIS, atualizadoEm: ISO }));
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const f = vi.spyOn(globalThis, "fetch");
    render(<Calculadora />);
    expect(await screen.findByText(`Sem conexão. Usando os preços de ${formatarDataLocal(ISO)}.`)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Largura (cm)"), "120");
    await userEvent.type(screen.getByLabelText("Altura (cm)"), "190");
    await userEvent.selectOptions(screen.getByLabelText("Vidro"), "Temperado incolor 8mm");
    expect(screen.getByText("Valor do vidro").closest(".total")).toHaveTextContent("R$ 866,40");
    expect(f).not.toHaveBeenCalled();
  });

  it("Usar no orçamento funciona sem conexão", async () => {
    window.localStorage.setItem("vidro-offline:materiais", JSON.stringify({ materiais: MATERIAIS, atualizadoEm: ISO }));
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    render(<Calculadora />);
    await screen.findByRole("option", { name: "Temperado incolor 8mm" });
    await userEvent.type(screen.getByLabelText("Largura (cm)"), "120");
    await userEvent.type(screen.getByLabelText("Altura (cm)"), "190");
    await userEvent.click(screen.getByRole("button", { name: "Usar no orçamento" }));
    expect(mocks.push).toHaveBeenCalledWith("/sistema/orcamentos/novo?largura=120.0&altura=190.0&quantidade=1&material=1");
  });

  it("sem lista guardada mostra a mensagem de conexão", async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    render(<Calculadora />);
    expect(await screen.findByText("Sem lista de vidros salva neste aparelho. Conecte-se uma vez para carregar.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Usar no orçamento" })).toBeDisabled();
  });

  it("sem nenhum vidro cadastrado mostra o aviso com atalho para Materiais", async () => {
    servidorMateriais([]);
    render(<Calculadora />);
    expect(await screen.findByText(/Nenhum tipo de vidro cadastrado\. Cadastre em/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Materiais" })).toHaveAttribute("href", "/sistema/materiais");
    expect(screen.getByRole("button", { name: "Usar no orçamento" })).toBeDisabled();
  });
});
