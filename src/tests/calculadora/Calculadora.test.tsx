import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Calculadora from "@/components/calculadora/Calculadora";
import * as sessao from "@/lib/auth/sessao";
import { servidorMateriais } from "./apoio";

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

const largura = () => screen.getByLabelText("Largura (cm)");
const altura = () => screen.getByLabelText("Altura (cm)");
const qtd = () => screen.getByLabelText("Qtd");

async function abrir() {
  servidorMateriais();
  render(<Calculadora />);
  await screen.findByRole("option", { name: "Temperado incolor 8mm" });
}

describe("Calculadora", () => {
  it("abre com campos vazios, Qtd 1, primeiro vidro em ordem alfabética e o pedido de preencher", async () => {
    await abrir();
    expect(largura()).toHaveValue("");
    expect(altura()).toHaveValue("");
    expect(qtd()).toHaveValue("1");
    expect(screen.getByLabelText("Vidro")).toHaveDisplayValue("Comum incolor 4mm");
    expect(screen.getByText("Preencha as medidas para ver o resultado.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Usar no orçamento" })).toBeDisabled();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("120 por 190 com Temperado incolor 8mm dá 2,28 m² e R$ 866,40", async () => {
    await abrir();
    await userEvent.type(largura(), "120");
    await userEvent.type(altura(), "190");
    await userEvent.selectOptions(screen.getByLabelText("Vidro"), "Temperado incolor 8mm");
    const r = screen.getByText("Área total").closest(".total") as HTMLElement;
    expect(r).toHaveTextContent("Área total2,28 m²");
    expect(r).toHaveTextContent("Preço por m²R$ 380,00");
    expect(r).toHaveTextContent("Valor do vidroR$ 866,40");
  });

  it("usa a área de 4 casas no valor (caso C3: 0,70 m² e R$ 314,87)", async () => {
    await abrir();
    await userEvent.type(largura(), "123,4");
    await userEvent.type(altura(), "56,7");
    await userEvent.selectOptions(screen.getByLabelText("Vidro"), "Espelho 4mm");
    const r = screen.getByText("Área total").closest(".total") as HTMLElement;
    expect(r).toHaveTextContent("0,70 m²");
    expect(r).toHaveTextContent("R$ 314,87");
  });

  it("resultado muito grande mostra com separador de milhar", async () => {
    await abrir();
    await userEvent.type(largura(), "1000");
    await userEvent.type(altura(), "1000");
    await userEvent.clear(qtd());
    await userEvent.type(qtd(), "999");
    await userEvent.selectOptions(screen.getByLabelText("Vidro"), "Espelho 4mm");
    const r = screen.getByText("Área total").closest(".total") as HTMLElement;
    expect(r).toHaveTextContent("99.900,00 m²");
    expect(r).toHaveTextContent("R$ 44.955.000,00");
  });
});

describe("validação por campo", () => {
  it("mensagens literais e Usar no orçamento desabilitado", async () => {
    await abrir();
    await userEvent.click(largura());
    await userEvent.tab();
    await userEvent.tab();
    expect(screen.getByText("Informe a largura.")).toBeInTheDocument();
    expect(screen.getByText("Informe a altura.")).toBeInTheDocument();
    await userEvent.clear(qtd());
    await userEvent.tab();
    expect(screen.getByText("Informe a quantidade.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Usar no orçamento" })).toBeDisabled();
    expect(screen.getByText("Preencha as medidas para ver o resultado.")).toBeInTheDocument();
  });

  it("acima de 1.000,0 cm mostra a mensagem do limite", async () => {
    await abrir();
    await userEvent.type(largura(), "1001");
    await userEvent.type(altura(), "1001");
    expect(screen.getByText("A largura deve ser de até 1.000,0 cm.")).toBeInTheDocument();
    expect(screen.getByText("A altura deve ser de até 1.000,0 cm.")).toBeInTheDocument();
  });

  it("não aceita letras nem sinal de menos e Qtd só aceita dígitos", async () => {
    await abrir();
    await userEvent.type(largura(), "-1a2");
    expect(largura()).toHaveValue("12");
    await userEvent.clear(qtd());
    await userEvent.type(qtd(), "1,5");
    expect(qtd()).toHaveValue("15");
  });

  it("120,55 vira 120,6 ao sair do campo e o cálculo usa o arredondado", async () => {
    await abrir();
    await userEvent.type(largura(), "120,55");
    await userEvent.type(altura(), "100");
    await userEvent.tab();
    expect(largura()).toHaveValue("120,6");
    // 120,6 x 100,0 / 10000 = 1,2060 m² a R$ 150,00
    expect(screen.getByText("Área total").closest(".total")).toHaveTextContent("1,21 m²");
    expect(screen.getByText("Área total").closest(".total")).toHaveTextContent("R$ 180,90");
  });
});
