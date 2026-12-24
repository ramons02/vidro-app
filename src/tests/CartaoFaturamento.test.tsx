import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CartaoFaturamento from "@/components/faturamento/CartaoFaturamento";
import * as api from "@/lib/faturamento/api";
import { gravarFaturamentoLocal, lerFaturamentoLocal } from "@/lib/faturamento/local";
import type { Faturamento } from "@/lib/faturamento/tipos";
import * as sessao from "@/lib/auth/sessao";

vi.mock("next/link", () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

const BASE: Faturamento = {
  ano: 2026,
  faturamento: "35000.75",
  limite: "81000.00",
  percentual: "43.2",
  restante: "45999.25",
  excedente: "0.00",
  aviso: "NENHUM",
  semDataConclusao: { quantidade: 0, valor: "0.00" },
  limiteHerdadoDe: null,
};

const ok = (dados: Faturamento) => ({ ok: true as const, dados, mensagem: "" });

beforeEach(() => {
  sessao.reiniciarParaTeste();
  vi.spyOn(sessao, "obterToken").mockReturnValue("jwt");
  vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(true);
});
afterEach(() => vi.restoreAllMocks());

describe("Cartão de faturamento na tela Início (HU-31)", () => {
  it("mostra faturamento, limite, percentual e quanto falta, sem aviso (CA-1)", async () => {
    vi.spyOn(api, "obterFaturamento").mockResolvedValue(ok(BASE));
    render(<CartaoFaturamento />);
    expect(await screen.findByText("R$ 35.000,75")).toBeInTheDocument();
    expect(screen.getByText(/limite de R\$ 81\.000,00/i)).toBeInTheDocument();
    expect(screen.getByText("43,2%")).toBeInTheDocument();
    expect(screen.getByText(/Faltam R\$ 45\.999,25/)).toBeInTheDocument();
    expect(screen.getByText("Acompanhamento interno. A apuração oficial é da contadora.")).toBeInTheDocument();
    expect(screen.queryByText(/Atenção:/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Limite do MEI ultrapassado/)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Ver faturamento/ })).toHaveAttribute("href", "/sistema/faturamento");
    expect(screen.getByRole("progressbar", { name: /Faturamento do limite/ })).toHaveAttribute("aria-valuenow", "43.2");
  });

  it("mostra o aviso de atenção a partir de 80% (CA-2)", async () => {
    vi.spyOn(api, "obterFaturamento").mockResolvedValue(ok({ ...BASE, percentual: "85.0", aviso: "ATENCAO" }));
    render(<CartaoFaturamento />);
    expect(await screen.findByText("Atenção: o faturamento passou de 80% do limite do MEI.")).toBeInTheDocument();
  });

  it("mostra o aviso de limite ultrapassado e o excedente (CA-3)", async () => {
    vi.spyOn(api, "obterFaturamento").mockResolvedValue(
      ok({ ...BASE, faturamento: "85000.50", percentual: "104.9", restante: "0.00", excedente: "4000.50", aviso: "ULTRAPASSADO" }),
    );
    render(<CartaoFaturamento />);
    expect(await screen.findByText("Limite do MEI ultrapassado. Fale com a contadora.")).toBeInTheDocument();
    expect(screen.getByText(/Excedente de R\$ 4\.000,50/)).toBeInTheDocument();
    expect(screen.queryByText(/Faltam/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Atenção:/)).not.toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "100");
  });

  it("informa as obras aprovadas sem data de conclusão, fora do total (CA-4)", async () => {
    vi.spyOn(api, "obterFaturamento").mockResolvedValue(ok({ ...BASE, semDataConclusao: { quantidade: 2, valor: "4500.50" } }));
    render(<CartaoFaturamento />);
    expect(await screen.findByText(/2 obras aprovadas sem data de conclusão, R\$ 4\.500,50, fora do total/)).toBeInTheDocument();
  });

  it("usa o singular com uma obra e some sem obras", async () => {
    const m = vi.spyOn(api, "obterFaturamento").mockResolvedValue(ok({ ...BASE, semDataConclusao: { quantidade: 1, valor: "10.00" } }));
    const { unmount } = render(<CartaoFaturamento />);
    expect(await screen.findByText(/1 obra aprovada sem data de conclusão, R\$ 10,00, fora do total/)).toBeInTheDocument();
    unmount();
    m.mockResolvedValue(ok(BASE));
    render(<CartaoFaturamento />);
    await screen.findByText("R$ 35.000,75");
    expect(screen.queryByText(/sem data de conclusão/)).not.toBeInTheDocument();
  });

  it("faturamento zero mostra 0,0% e nenhum aviso", async () => {
    vi.spyOn(api, "obterFaturamento").mockResolvedValue(ok({ ...BASE, faturamento: "0.00", percentual: "0.0", restante: "81000.00" }));
    render(<CartaoFaturamento />);
    expect(await screen.findByText("0,0%")).toBeInTheDocument();
    expect(screen.getByText(/Faltam R\$ 81\.000,00/)).toBeInTheDocument();
  });

  it("grava o último valor e, sem conexão, mostra a cópia com a data, sem chamar a API", async () => {
    const buscar = vi.spyOn(api, "obterFaturamento").mockResolvedValue(ok(BASE));
    const { unmount } = render(<CartaoFaturamento />);
    await screen.findByText("R$ 35.000,75");
    expect(lerFaturamentoLocal()?.faturamento.faturamento).toBe("35000.75");
    unmount();
    buscar.mockClear();
    vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    gravarFaturamentoLocal(BASE, new Date("2026-12-23T13:15:00Z"));
    render(<CartaoFaturamento />);
    expect(await screen.findByText("R$ 35.000,75")).toBeInTheDocument();
    expect(screen.getByText("Atualizado em 23/12/2026 às 10:15")).toBeInTheDocument();
    expect(buscar).not.toHaveBeenCalled();
  });

  it("falha de rede usa a cópia guardada", async () => {
    gravarFaturamentoLocal(BASE, new Date("2026-12-23T13:15:00Z"));
    vi.spyOn(api, "obterFaturamento").mockResolvedValue({ ok: false, tipo: "rede", mensagem: "Sem conexão", erros: [] });
    render(<CartaoFaturamento />);
    expect(await screen.findByText("Atualizado em 23/12/2026 às 10:15")).toBeInTheDocument();
  });

  it("sem conexão e sem cópia avisa para conectar uma vez", async () => {
    vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(false);
    render(<CartaoFaturamento />);
    expect(await screen.findByText("Sem faturamento guardado neste aparelho. Conecte-se uma vez para carregar.")).toBeInTheDocument();
  });

  it("erro do servidor mostra mensagem e tenta de novo", async () => {
    const m = vi.spyOn(api, "obterFaturamento").mockResolvedValueOnce({ ok: false, tipo: "erro", mensagem: "x", erros: [] });
    m.mockResolvedValue(ok(BASE));
    render(<CartaoFaturamento />);
    expect(await screen.findByText("Não foi possível carregar o faturamento. Tente novamente.")).toBeInTheDocument();
    screen.getByRole("button", { name: "Tentar o faturamento de novo" }).click();
    expect(await screen.findByText("R$ 35.000,75")).toBeInTheDocument();
  });

  it("avisa quando o limite do ano é o de um ano anterior", async () => {
    vi.spyOn(api, "obterFaturamento").mockResolvedValue(ok({ ...BASE, ano: 2029, limite: "140000.00", limiteHerdadoDe: 2028 }));
    render(<CartaoFaturamento />);
    expect(await screen.findByText(/Limite de 2028 \(2029 ainda não tem limite próprio\)/)).toBeInTheDocument();
  });

  it("só guarda totais no aparelho, sem texto de venda", async () => {
    vi.spyOn(api, "obterFaturamento").mockResolvedValue(ok(BASE));
    render(<CartaoFaturamento />);
    await screen.findByText("R$ 35.000,75");
    expect(Object.keys(lerFaturamentoLocal()!.faturamento).sort()).toEqual(
      ["ano", "aviso", "excedente", "faturamento", "limite", "limiteHerdadoDe", "percentual", "restante", "semDataConclusao"].sort(),
    );
  });
});
