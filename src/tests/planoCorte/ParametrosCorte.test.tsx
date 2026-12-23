import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ParametrosCorte from "@/components/relatorio/ParametrosCorte";
import * as sessao from "@/lib/auth/sessao";
import { validarParametros } from "@/lib/planoCorte/parametros";
import { servidorFalso } from "../orcamento/apoio";
import { rotaParametros } from "./apoio";

beforeEach(() => vi.spyOn(sessao, "obterToken").mockReturnValue("jwt"));
afterEach(() => vi.restoreAllMocks());

const MSG_SERRA = "A perda de serra deve ficar entre 0 e 1 cm.";
const MSG_BARRA = "O comprimento da barra deve ser maior que zero e no máximo 1.200 cm.";

describe("validarParametros (FR-007)", () => {
  it("aceita barra e serra dentro do limite e devolve texto com ponto e 1 casa", () => {
    expect(validarParametros("600", "0,5").dados).toEqual({ comprimentoBarraCm: "600.0", perdaSerraCm: "0.5" });
    expect(validarParametros("1.200,0", "0").dados).toEqual({ comprimentoBarraCm: "1200.0", perdaSerraCm: "0.0" });
    expect(validarParametros("0,1", "1").dados).toEqual({ comprimentoBarraCm: "0.1", perdaSerraCm: "1.0" });
  });
  it("recusa serra fora de 0 a 1, com mais de 1 casa ou vazia", () => {
    for (const s of ["1,1", "2", "0,25", "", "abc", "-0,1"]) expect(validarParametros("600", s).erros.serra).toBe(MSG_SERRA);
  });
  it("recusa barra zero, acima de 1.200 ou inválida", () => {
    for (const b of ["0", "0,0", "1200,1", "", "x"]) expect(validarParametros(b, "0,3").erros.barra).toBe(MSG_BARRA);
  });
});

describe("Cartão Parâmetros de corte (Cenário 3)", () => {
  const abrir = (onSalvo = vi.fn()) => {
    render(<ParametrosCorte comprimentoBarraCm="600.0" perdaSerraCm="0.3" onSalvo={onSalvo} />);
    return onSalvo;
  };

  it("mostra os valores vigentes com vírgula", () => {
    abrir();
    expect(screen.getByLabelText("Comprimento da barra (cm)")).toHaveValue("600,0");
    expect(screen.getByLabelText("Perda de serra (cm)")).toHaveValue("0,3");
  });

  it("salva 0,5 cm de serra e avisa o plano para recalcular", async () => {
    const corpos: unknown[] = [];
    servidorFalso({ rotas: [rotaParametros(corpos)] });
    const onSalvo = abrir();
    const campo = screen.getByLabelText("Perda de serra (cm)");
    await userEvent.clear(campo);
    await userEvent.type(campo, "0,5");
    await userEvent.click(screen.getByRole("button", { name: "Salvar parâmetros" }));
    expect(await screen.findByText("Parâmetros de corte salvos.")).toBeInTheDocument();
    expect(corpos).toEqual([{ comprimentoBarraCm: "600.0", perdaSerraCm: "0.5" }]);
    expect(onSalvo).toHaveBeenCalledTimes(1);
  });

  it("valores fora do limite mostram a mensagem sem chamar a API", async () => {
    const corpos: unknown[] = [];
    servidorFalso({ rotas: [rotaParametros(corpos)] });
    abrir();
    const serra = screen.getByLabelText("Perda de serra (cm)");
    await userEvent.clear(serra);
    await userEvent.type(serra, "1,5");
    const barra = screen.getByLabelText("Comprimento da barra (cm)");
    await userEvent.clear(barra);
    await userEvent.type(barra, "1300");
    await userEvent.click(screen.getByRole("button", { name: "Salvar parâmetros" }));
    expect(screen.getByText(MSG_SERRA)).toBeInTheDocument();
    expect(screen.getByText(MSG_BARRA)).toBeInTheDocument();
    expect(corpos).toHaveLength(0);
  });

  it("mostra a mensagem da API (400) e mantém o digitado", async () => {
    servidorFalso({ rotas: [rotaParametros([], { status: 400, mensagem: MSG_SERRA })] });
    abrir();
    await userEvent.click(screen.getByRole("button", { name: "Salvar parâmetros" }));
    expect(await screen.findByText(MSG_SERRA)).toBeInTheDocument();
    expect(screen.getByLabelText("Perda de serra (cm)")).toHaveValue("0,3");
  });

  it("sem conexão avisa e mantém o digitado (FR-012)", async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const corpos: unknown[] = [];
    servidorFalso({ rotas: [rotaParametros(corpos)] });
    abrir();
    const serra = screen.getByLabelText("Perda de serra (cm)");
    await userEvent.clear(serra);
    await userEvent.type(serra, "0,5");
    await userEvent.click(screen.getByRole("button", { name: "Salvar parâmetros" }));
    expect(screen.getByText("Sem conexão. Conecte-se para salvar.")).toBeInTheDocument();
    expect(serra).toHaveValue("0,5");
    expect(corpos).toHaveLength(0);
  });

  it("desabilita o botão durante o salvamento e salva uma vez só", async () => {
    const corpos: unknown[] = [];
    servidorFalso({ rotas: [rotaParametros(corpos)] });
    abrir();
    const b = screen.getByRole("button", { name: "Salvar parâmetros" });
    await userEvent.dblClick(b);
    await waitFor(() => expect(screen.getByText("Parâmetros de corte salvos.")).toBeInTheDocument());
    expect(corpos).toHaveLength(1);
  });
});
