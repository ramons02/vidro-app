import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ListaOrcamentos from "@/components/orcamento/ListaOrcamentos";
import Proposta from "@/components/proposta/Proposta";
import * as sessao from "@/lib/auth/sessao";
import { servidorFalso } from "./apoio";
import { apiListaFalsa, ficarOffline, semearListaLocal } from "./apoioLista";
import { semearSincronizado } from "../proposta/apoio";
import { ROTA_PROPOSTA } from "../proposta/apoioAssinatura";

vi.mock("next/link", () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

beforeEach(() => vi.spyOn(sessao, "obterToken").mockReturnValue("jwt"));
afterEach(() => vi.restoreAllMocks());

describe("Lista offline (FR-008, SC-002)", () => {
  it("online guarda a lista e offline filtra e busca sem chamar a API", async () => {
    apiListaFalsa();
    const { unmount } = render(<ListaOrcamentos />);
    await screen.findAllByRole("listitem");
    unmount();
    vi.restoreAllMocks();
    vi.spyOn(sessao, "obterToken").mockReturnValue("jwt");
    ficarOffline();
    const { spy } = apiListaFalsa();
    render(<ListaOrcamentos />);
    expect(await screen.findAllByRole("listitem")).toHaveLength(4);
    expect(screen.getByText("Mostrando os dados guardados neste aparelho.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Enviado" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: "Todos" }));
    await userEvent.type(screen.getByLabelText("Buscar orçamento"), "María");
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByText("Maria Fernandes")).toBeInTheDocument();
    expect(spy).not.toHaveBeenCalled();
  });

  it("offline sem lista guardada avisa para conectar uma vez", async () => {
    ficarOffline();
    render(<ListaOrcamentos />);
    expect(await screen.findByText("Sem lista de orçamentos salva neste aparelho. Conecte-se uma vez para carregar.")).toBeInTheDocument();
  });

  it("falha de rede com lista guardada mostra a lista local", async () => {
    semearListaLocal();
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("rede"));
    render(<ListaOrcamentos />);
    expect(await screen.findAllByRole("listitem")).toHaveLength(4);
    expect(screen.getByText("Mostrando os dados guardados neste aparelho.")).toBeInTheDocument();
  });

  it("offline, Aprovar e Recusar avisam que exigem conexão e não pedem confirmação", async () => {
    const o = semearSincronizado("ENVIADO");
    ficarOffline();
    const { spy } = servidorFalso({ rotas: [ROTA_PROPOSTA("ENVIADO")] });
    render(<Proposta referencia={o.idLocal} />);
    await userEvent.click(await screen.findByRole("button", { name: "Aprovar" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Aprovar ou recusar exige conexão.");
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Recusar" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Aprovar ou recusar exige conexão.");
    expect(spy.mock.calls.some((c) => /\/(aprovar|recusar)$/.test(String(c[0])))).toBe(false);
  });
});
