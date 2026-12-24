import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PlanoCorte from "@/components/relatorio/PlanoCorte";
import * as sessao from "@/lib/auth/sessao";
import { avisoPecaMaior, cm1Br, decimos, metrosBr } from "@/lib/planoCorte/tipos";
import { servidorFalso } from "../orcamento/apoio";
import { plano, rotaEnvio, rotaPdf, rotaPlano } from "./apoio";

beforeEach(() => {
  vi.spyOn(sessao, "obterToken").mockReturnValue("jwt");
  Object.assign(URL, { createObjectURL: vi.fn(() => "blob:http://localhost/pdf-1"), revokeObjectURL: vi.fn() });
});
afterEach(() => vi.restoreAllMocks());

const abrir = async (p: unknown = plano(), rotas: unknown[] = [], idServidor: number | null = 41) => {
  const s = servidorFalso({ rotas: [rotaPlano(() => p), ...rotas] as never });
  render(<PlanoCorte idServidor={idServidor} />);
  await screen.findByText("Plano de corte #0144");
  return s;
};

describe("Formatos (FR-006, FR-013)", () => {
  it("exibe cm com 1 casa e metros com 2, vírgula e HALF_UP", () => {
    expect(cm1Br("520.6")).toBe("520,6");
    expect(cm1Br("0.25")).toBe("0,3");
    expect(metrosBr("19.92")).toBe("19,92");
    expect(metrosBr("6.405")).toBe("6,41");
    expect(decimos("520.6")).toBe(5206);
    expect(avisoPecaMaior("700.0", "600.0")).toBe("Peça de 700,0 cm maior que a barra de 600,0 cm.");
  });
});

describe("Plano de corte (CA-1 a CA-4)", () => {
  it("mostra folgas da linha, total de perfil e de barras", async () => {
    await abrir();
    expect(screen.getByText("Suprema 25: trespasse 3,0 cm, desconto de altura 4,0 cm")).toBeInTheDocument();
    expect(screen.getByText("Total de perfil: 19,92 m")).toBeInTheDocument();
    expect(screen.getByText("Barras: 5")).toBeInTheDocument();
  });

  it("agrupa por perfil e cor e mostra uso e sobra de cada barra em cm", async () => {
    await abrir();
    const marco = screen.getByRole("region", { name: "Marco Suprema 25 Branco" });
    expect(within(marco).getByText("4 peças, 6,40 m, 2 barras")).toBeInTheDocument();
    expect(within(marco).getByText("Barra 1: usado 520,6 cm, sobra 79,4 cm")).toBeInTheDocument();
    expect(within(marco).getByText("Barra 2: usado 120,0 cm, sobra 480,0 cm")).toBeInTheDocument();
    const mont = screen.getByRole("region", { name: "Montante Suprema 25 Branco" });
    expect(within(mont).getByText("Barra 1: usado 581,2 cm, sobra 18,8 cm")).toBeInTheDocument();
    expect(within(mont).getByText("Barra 2: usado 348,6 cm, sobra 251,4 cm")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Travessa Suprema 25 Branco" })).toBeInTheDocument();
  });

  it("cada peça mostra nome, medida e ângulo", async () => {
    await abrir();
    const marco = screen.getByRole("region", { name: "Marco Suprema 25 Branco" });
    expect(within(marco).getAllByText("Marco superior/inferior")).toHaveLength(2);
    expect(within(marco).getAllByText("200,0 cm")).toHaveLength(2);
    expect(within(marco).getAllByText("45° / 45°").length).toBe(4);
    const tr = screen.getByRole("region", { name: "Travessa Suprema 25 Branco" });
    expect(within(tr).getAllByText("90° / 90°")).toHaveLength(8);
  });

  it("recalcula a cada abertura: pede o plano ao servidor", async () => {
    const s = await abrir();
    expect(s.pedidos.filter((p) => p.metodo === "GET" && /plano-corte\/41$/.test(p.caminho))).toHaveLength(1);
  });
});

describe("Estados vazios e de bloqueio (Cenário 4, FR-008)", () => {
  it("sem esquadria mostra a mensagem da API", async () => {
    servidorFalso({ rotas: [rotaPlano(() => null, 422, "Este orçamento não tem esquadria de alumínio.")] as never });
    render(<PlanoCorte idServidor={41} />);
    expect(await screen.findByText("Este orçamento não tem esquadria de alumínio.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Enviar plano de corte" })).not.toBeInTheDocument();
  });

  it("não aprovado mostra a mensagem da API", async () => {
    servidorFalso({ rotas: [rotaPlano(() => null, 422, "O plano de corte só é gerado para orçamento Aprovado.")] as never });
    render(<PlanoCorte idServidor={41} />);
    expect(await screen.findByText("O plano de corte só é gerado para orçamento Aprovado.")).toBeInTheDocument();
  });

  it("peça maior que a barra fica à parte, com aviso, e bloqueia o envio", async () => {
    await abrir(
      plano({
        pecasForaDaBarra: [{ itemId: 901, peca: "Montante", medidaCm: "700.0" }],
        avisos: ["Peça de 700,0 cm maior que a barra de 600,0 cm."],
        podeEnviar: false,
      }),
    );
    expect(screen.getByText("Peça de 700,0 cm maior que a barra de 600,0 cm.")).toBeInTheDocument();
    const fora = screen.getByRole("region", { name: "Peças fora da barra" });
    expect(within(fora).getByText("Montante: 700,0 cm")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Enviar plano de corte" })).toBeDisabled();
  });

  it("orçamento ainda não sincronizado pede a sincronização", async () => {
    servidorFalso({ rotas: [] });
    render(<PlanoCorte idServidor={null} />);
    expect(await screen.findByText("Sincronize o orçamento antes de abrir o plano de corte.")).toBeInTheDocument();
  });

  it("sem conexão ao abrir avisa", async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    servidorFalso({ rotas: [] });
    render(<PlanoCorte idServidor={41} />);
    expect(await screen.findByText("Sem conexão. Conecte-se para ver o plano de corte.")).toBeInTheDocument();
  });
});

describe("Envio (Cenário 2, FR-009, FR-012, FR-015)", () => {
  it("gera o PDF, registra o envio e mostra o histórico", async () => {
    const s = await abrir(plano(), [rotaPdf, rotaEnvio]);
    await userEvent.click(screen.getByRole("button", { name: "Enviar plano de corte" }));
    expect(await screen.findByText("Envio registrado.")).toBeInTheDocument();
    const hist = screen.getByRole("region", { name: "Envios registrados" });
    expect(within(hist).getByText("23/12/2026 10:15")).toBeInTheDocument();
    expect(s.pedidos.filter((p) => /pdf$/.test(p.caminho))).toHaveLength(1);
    expect(s.pedidos.filter((p) => /envios$/.test(p.caminho))).toHaveLength(1);
  });

  it("mostra o histórico vindo da API", async () => {
    await abrir(plano({ envios: [{ id: 3, enviadoEm: "2026-12-23T10:15:00-03:00" }] }));
    expect(within(screen.getByRole("region", { name: "Envios registrados" })).getByText("23/12/2026 10:15")).toBeInTheDocument();
  });

  it("duplo toque registra um único envio", async () => {
    const s = await abrir(plano(), [rotaPdf, rotaEnvio]);
    await userEvent.dblClick(screen.getByRole("button", { name: "Enviar plano de corte" }));
    await screen.findByText("Envio registrado.");
    expect(s.pedidos.filter((p) => /envios$/.test(p.caminho))).toHaveLength(1);
  });

  it("sem conexão avisa e não chama a API", async () => {
    const s = await abrir(plano(), [rotaPdf, rotaEnvio]);
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    await userEvent.click(screen.getByRole("button", { name: "Enviar plano de corte" }));
    expect(screen.getByText("Sem conexão. Conecte-se para enviar.")).toBeInTheDocument();
    expect(s.pedidos.filter((p) => p.metodo === "POST")).toHaveLength(0);
  });

  it("o botão fica desabilitado enquanto envia", async () => {
    let liberar: () => void = () => {};
    const segura = new Promise<void>((r) => (liberar = r));
    const s = await abrir(plano(), [{ ...rotaPdf, responder: rotaPdf.responder }, rotaEnvio]);
    const original = s.spy.getMockImplementation()!;
    s.spy.mockImplementation(async (e, i) => {
      if (String(e).endsWith("/pdf")) await segura;
      return original(e, i);
    });
    await userEvent.click(screen.getByRole("button", { name: "Enviar plano de corte" }));
    expect(screen.getByRole("button", { name: "Enviando…" })).toBeDisabled();
    liberar();
    await waitFor(() => expect(screen.getByRole("button", { name: "Enviar plano de corte" })).toBeEnabled());
  });

  it("falha do PDF mostra a mensagem e não registra envio", async () => {
    const s = await abrir(plano(), [
      { metodo: "POST", caminho: /plano-corte\/41\/pdf$/, responder: () => ({ status: 422, corpo: { mensagem: "Há pendências no plano de corte." } }) },
      rotaEnvio,
    ]);
    await userEvent.click(screen.getByRole("button", { name: "Enviar plano de corte" }));
    expect(await screen.findByText("Há pendências no plano de corte.")).toBeInTheDocument();
    expect(s.pedidos.filter((p) => /envios$/.test(p.caminho))).toHaveLength(0);
  });
});

describe("Parâmetros na aba (Cenário 3)", () => {
  it("salvar os parâmetros pede o plano de novo", async () => {
    const s = await abrir(plano(), [
      { metodo: "PUT", caminho: /parametros-producao$/, responder: (c: unknown) => ({ status: 200, corpo: { mensagem: "Parâmetros de corte salvos.", dados: c } }) },
    ]);
    const serra = screen.getByLabelText("Perda de serra (cm)");
    await userEvent.clear(serra);
    await userEvent.type(serra, "0,5");
    await userEvent.click(screen.getByRole("button", { name: "Salvar parâmetros" }));
    await waitFor(() => expect(s.pedidos.filter((p) => p.metodo === "GET" && /plano-corte\/41$/.test(p.caminho))).toHaveLength(2));
  });
});
