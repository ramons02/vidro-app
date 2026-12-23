import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Inicio from "@/components/inicio/Inicio";
import { lerResumoLocal } from "@/lib/inicio/resumoLocal";
import { chamadasInicio, entrarComoPaulo, RESUMO, RESUMO_VAZIO, servidorInicio } from "./inicioApoio";

vi.mock("next/link", () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

beforeEach(() => entrarComoPaulo());
afterEach(() => vi.restoreAllMocks());

const ok = (dados: unknown) => ({ status: 200, corpo: { mensagem: "Resumo carregado.", dados } });

describe("Início: estados (FR-011, FR-015)", () => {
  it("mostra esqueleto enquanto carrega e depois o resumo", async () => {
    servidorInicio(() => ok(RESUMO));
    render(<Inicio />);
    expect(screen.getByRole("status", { name: "Carregando resumo" })).toBeInTheDocument();
    expect(await screen.findByText("R$ 38.450,00")).toBeInTheDocument();
    expect(screen.queryByRole("status", { name: "Carregando resumo" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Olá, Paulo" })).toBeInTheDocument();
    expect(screen.getByText("#0148")).toBeInTheDocument();
    expect(screen.getByText("Medição · Maria Exemplo")).toBeInTheDocument();
  });

  it("resumo vazio mostra zeros e os dois estados vazios", async () => {
    servidorInicio(() => ok(RESUMO_VAZIO));
    render(<Inicio />);
    expect(await screen.findAllByText("R$ 0,00")).toHaveLength(2);
    expect(screen.getByText("Nenhum orçamento ainda.")).toBeInTheDocument();
    expect(screen.getByText("Nenhum compromisso marcado.")).toBeInTheDocument();
  });

  it("guarda o último resumo no aparelho", async () => {
    servidorInicio(() => ok(RESUMO));
    render(<Inicio />);
    await screen.findByText("R$ 38.450,00");
    expect(lerResumoLocal()?.resumo.indicadores.aprovadoNoMes).toBe("38450.00");
  });

  it("falha mostra a mensagem, mantém atalhos e tenta de novo", async () => {
    let n = 0;
    const s = servidorInicio(() => (++n === 1 ? { status: 500, corpo: { mensagem: "Não foi possível carregar o resumo." } } : ok(RESUMO)));
    render(<Inicio />);
    expect(await screen.findByText("Não foi possível carregar o resumo. Tente novamente.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Calculadora" })).toBeInTheDocument();
    expect(screen.queryByText("R$ 38.450,00")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(await screen.findByText("R$ 38.450,00")).toBeInTheDocument();
    expect(chamadasInicio(s)).toBe(2);
    expect(screen.queryByText("Não foi possível carregar o resumo. Tente novamente.")).not.toBeInTheDocument();
  });

  it("reconsulta quando o foco volta para o app e atualiza os números", async () => {
    let n = 0;
    const s = servidorInicio(() => ok(++n === 1 ? RESUMO : { ...RESUMO, indicadores: { ...RESUMO.indicadores, aprovadoNoMes: "40000.00" } }));
    render(<Inicio />);
    await screen.findByText("R$ 38.450,00");
    act(() => {
      window.dispatchEvent(new Event("focus"));
    });
    await waitFor(() => expect(screen.getByText("R$ 40.000,00")).toBeInTheDocument());
    expect(chamadasInicio(s)).toBe(2);
    expect(screen.getByText("R$ 40.000,00")).toBeInTheDocument();
  });

  it("sessão expirada (401) encerra a sessão", async () => {
    servidorInicio(() => ({ status: 401, corpo: { mensagem: "Sessão expirada. Entre novamente." } }));
    const { expirarSessao } = await import("@/lib/auth/sessao");
    const espiao = vi.spyOn(await import("@/lib/auth/sessao"), "expirarSessao").mockImplementation(() => undefined);
    render(<Inicio />);
    await waitFor(() => expect(espiao).toHaveBeenCalled());
    expect(expirarSessao).toBeDefined();
  });
});
