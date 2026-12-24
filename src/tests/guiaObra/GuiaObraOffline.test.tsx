import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import GuiaObra from "@/components/relatorio/GuiaObra";
import * as sessao from "@/lib/auth/sessao";
import { servidorFalso } from "../orcamento/apoio";
import { guia, INSTALADOR, rotaGuia } from "./apoio";

beforeEach(() => vi.spyOn(sessao, "obterToken").mockReturnValue("jwt"));
afterEach(() => vi.restoreAllMocks());

describe("Guia da obra sem conexão (FR-009)", () => {
  it("sem conexão ao marcar avisa e mantém o estado anterior, sem chamar a API", async () => {
    const s = servidorFalso({ rotas: [rotaGuia(() => guia())] });
    render(<GuiaObra idServidor={41} />);
    const caixa = await screen.findByRole("checkbox", { name: INSTALADOR[0] });
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    await userEvent.click(caixa);
    expect(screen.getByText("Sem conexão. Conecte-se para marcar etapas.")).toBeInTheDocument();
    expect(caixa).not.toBeChecked();
    expect(s.pedidos.filter((p) => p.metodo === "PUT")).toHaveLength(0);
  });

  it("falha de rede na chamada reverte a marca com o aviso", async () => {
    servidorFalso({ rotas: [rotaGuia(() => guia())] });
    render(<GuiaObra idServidor={41} />);
    const caixa = await screen.findByRole("checkbox", { name: INSTALADOR[0] });
    (globalThis.fetch as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new TypeError("falhou"));
    await userEvent.click(caixa);
    expect(await screen.findByText("Sem conexão. Conecte-se para marcar etapas.")).toBeInTheDocument();
    await waitFor(() => expect(caixa).not.toBeChecked());
    expect(screen.getByText("0 de 7 concluídos")).toBeInTheDocument();
  });

  it("recusa do servidor (409) reverte a marca e mostra a mensagem", async () => {
    servidorFalso({
      rotas: [
        rotaGuia(() => guia()),
        { metodo: "PUT", caminho: /guia-obra\/41\/etapas\/11$/, responder: () => ({ status: 409, corpo: { mensagem: "A entrega já foi assinada." } }) },
      ],
    });
    render(<GuiaObra idServidor={41} />);
    const caixa = await screen.findByRole("checkbox", { name: INSTALADOR[0] });
    await userEvent.click(caixa);
    expect(await screen.findByText("A entrega já foi assinada.")).toBeInTheDocument();
    await waitFor(() => expect(caixa).not.toBeChecked());
  });

  it("sem conexão ao abrir mostra o aviso", async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    render(<GuiaObra idServidor={41} />);
    expect(await screen.findByText("Sem conexão. Conecte-se para ver a guia.")).toBeInTheDocument();
  });
});
