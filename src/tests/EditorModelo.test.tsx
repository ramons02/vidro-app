import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import EditorModelo from "@/components/documentos/EditorModelo";
import * as sessao from "@/lib/auth/sessao";
import { servidorFalso } from "./orcamento/apoio";
import { MODELO, rotasDocumentos } from "./documentosApoio";

beforeEach(() => vi.spyOn(sessao, "obterToken").mockReturnValue("jwt"));
afterEach(() => vi.restoreAllMocks());

const modelo = (extra = {}) => ({ ...MODELO, entradaPercentual: "50", ...extra });

describe("Editor do modelo de contrato", () => {
  it("mostra o aviso de modelo de exemplo enquanto não foi salvo (FR-012)", () => {
    render(<EditorModelo modelo={modelo()} onSalvo={() => undefined} onCancelar={() => undefined} />);
    expect(screen.getByText("Modelo de exemplo. Revise as cláusulas antes de usar.")).toBeInTheDocument();
  });

  it("sem o aviso quando o modelo já foi revisado", () => {
    render(<EditorModelo modelo={modelo({ exemplo: false })} onSalvo={() => undefined} onCancelar={() => undefined} />);
    expect(screen.queryByText(/Modelo de exemplo/)).not.toBeInTheDocument();
  });

  it("lista os campos permitidos e conta os caracteres do texto", async () => {
    render(<EditorModelo modelo={modelo({ texto: "abc" })} onSalvo={() => undefined} onCancelar={() => undefined} />);
    expect(screen.getByText("{{contratada}}")).toBeInTheDocument();
    expect(screen.getByText("{{numero_orcamento}}")).toBeInTheDocument();
    expect(screen.getByText("3 / 20000")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Texto das cláusulas"), "de");
    expect(screen.getByText("5 / 20000")).toBeInTheDocument();
  });

  it("recusa campo desconhecido sem chamar a API (FR-011)", async () => {
    const s = servidorFalso({ rotas: rotasDocumentos() });
    render(<EditorModelo modelo={modelo()} onSalvo={() => undefined} onCancelar={() => undefined} />);
    const area = screen.getByLabelText("Texto das cláusulas");
    await userEvent.clear(area);
    await userEvent.click(area);
    await userEvent.paste("Objeto {{objeto}} e {{xyz}}");
    await userEvent.click(screen.getByRole("button", { name: "Salvar modelo" }));
    expect(screen.getByText("Campo desconhecido: {{xyz}}.")).toBeInTheDocument();
    expect(s.pedidos.filter((p) => p.metodo === "PUT")).toHaveLength(0);
  });

  it("recusa texto vazio", async () => {
    render(<EditorModelo modelo={modelo()} onSalvo={() => undefined} onCancelar={() => undefined} />);
    await userEvent.clear(screen.getByLabelText("Texto das cláusulas"));
    await userEvent.click(screen.getByRole("button", { name: "Salvar modelo" }));
    expect(screen.getByText("O texto do modelo deve ter de 1 a 20000 caracteres.")).toBeInTheDocument();
  });

  it("salva título, texto e padrões e avisa o resultado", async () => {
    let enviado: unknown;
    const aoSalvar = vi.fn();
    servidorFalso({
      rotas: rotasDocumentos([
        { metodo: "PUT", caminho: /contratos\/modelo$/, responder: (c) => ((enviado = c), { status: 200, corpo: { mensagem: "Modelo salvo. Os próximos contratos usarão o texto novo.", dados: { ...MODELO, exemplo: false, versao: 2 } } }) },
      ]),
    });
    render(<EditorModelo modelo={modelo()} onSalvo={aoSalvar} onCancelar={() => undefined} />);
    await userEvent.clear(screen.getByLabelText("Prazo padrão (dias úteis)"));
    await userEvent.type(screen.getByLabelText("Prazo padrão (dias úteis)"), "20");
    await userEvent.click(screen.getByRole("button", { name: "Salvar modelo" }));
    await vi.waitFor(() => expect(aoSalvar).toHaveBeenCalled());
    expect(enviado).toEqual({ titulo: MODELO.titulo, texto: MODELO.texto, entradaPercentual: 50, prazoDiasUteis: 20, garantiaMeses: 12 });
    expect(aoSalvar.mock.calls[0][1]).toBe("Modelo salvo. Os próximos contratos usarão o texto novo.");
  });
});
