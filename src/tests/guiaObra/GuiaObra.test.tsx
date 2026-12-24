import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import GuiaObra from "@/components/relatorio/GuiaObra";
import * as sessao from "@/lib/auth/sessao";
import type { GuiaObra as Guia } from "@/lib/guiaObra/tipos";
import { servidorFalso } from "../orcamento/apoio";
import { area, canvasFalso, tracar } from "../proposta/apoioAssinatura";
import { CLIENTE, guia, INSTALADOR, lista, rotaGuia } from "./apoio";

beforeEach(() => vi.spyOn(sessao, "obterToken").mockReturnValue("jwt"));
afterEach(() => vi.restoreAllMocks());

const completa = (): Guia => guia({ feitasInstalador: 7, feitasCliente: 5, podeAssinar: true });

describe("Guia da obra: listas e marcação (CA-1, CA-3, CA-4, FR-003)", () => {
  it("mostra as duas listas com os textos da spec e os contadores", async () => {
    servidorFalso({ rotas: [rotaGuia(() => guia({ feitasInstalador: 3 }))] });
    render(<GuiaObra idServidor={41} />);
    expect(await screen.findByText("Guia da obra #0148")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Guia do instalador: separação, corte e montagem" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Guia do cliente: conferência da entrega" })).toBeInTheDocument();
    for (const t of [...INSTALADOR, ...CLIENTE]) expect(screen.getByText(t)).toBeInTheDocument();
    expect(screen.getByText("3 de 7 concluídos")).toBeInTheDocument();
    expect(screen.getByText("0 de 5 concluídos")).toBeInTheDocument();
  });

  it("marca e desmarca na hora, enviando o PUT", async () => {
    const s = servidorFalso({
      rotas: [
        rotaGuia(() => guia()),
        { metodo: "PUT", caminho: /guia-obra\/41\/etapas\/11$/, responder: () => ({ status: 200, corpo: { dados: { podeAssinar: false } } }) },
      ],
    });
    render(<GuiaObra idServidor={41} />);
    const caixa = await screen.findByRole("checkbox", { name: INSTALADOR[0] });
    await userEvent.click(caixa);
    expect(caixa).toBeChecked();
    expect(screen.getByText("1 de 7 concluídos")).toBeInTheDocument();
    await userEvent.click(caixa);
    expect(screen.getByText("0 de 7 concluídos")).toBeInTheDocument();
    await waitFor(() => expect(s.pedidos.filter((p) => p.metodo === "PUT").map((p) => p.corpo)).toEqual([{ concluida: true }, { concluida: false }]));
  });

  it("orçamento só com vidro mostra a lista de quatro etapas e o aviso", async () => {
    const vidro = ["Separar os vidros e as ferragens conforme o projeto", "Conferir as medidas dos vãos na obra", "Instalar o vidro e as ferragens", "Fixar, vedar com silicone neutro e testar"];
    servidorFalso({ rotas: [rotaGuia(() => guia({ tipoGuia: "VIDRO", listas: [lista("INSTALADOR", vidro, 11), lista("CLIENTE", CLIENTE, 21)] }))] });
    render(<GuiaObra idServidor={41} />);
    expect(await screen.findByText("0 de 4 concluídos")).toBeInTheDocument();
    expect(screen.getByText("Orçamento só com vidro: a lista do instalador traz as etapas de vidro.")).toBeInTheDocument();
  });
});

describe("Assinatura final de entrega (CA-5, FR-006, FR-007)", () => {
  it("com etapa pendente mostra o aviso e mantém Assinar desabilitado", async () => {
    canvasFalso();
    servidorFalso({ rotas: [rotaGuia(() => guia({ feitasInstalador: 2 }))] });
    render(<GuiaObra idServidor={41} />);
    expect(await screen.findByText("Conclua todas as etapas antes de assinar.")).toBeInTheDocument();
    expect(screen.getByText("Assinatura final de entrega (cliente)")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Assinar" })).toBeDisabled();
  });

  it("com tudo concluído, Assinar só habilita depois de desenhar; Limpar apaga o desenho", async () => {
    canvasFalso();
    servidorFalso({ rotas: [rotaGuia(completa)] });
    render(<GuiaObra idServidor={41} />);
    await screen.findByText("Guia da obra #0148");
    expect(screen.queryByText("Conclua todas as etapas antes de assinar.")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Assinar" })).toBeDisabled();
    tracar(area());
    expect(screen.getByRole("button", { name: "Assinar" })).toBeEnabled();
    await userEvent.click(screen.getByRole("button", { name: "Limpar" }));
    expect(screen.getByRole("button", { name: "Assinar" })).toBeDisabled();
  });

  it("pede confirmação, registra uma única entrega e fica em somente leitura com Entregue em", async () => {
    canvasFalso();
    const s = servidorFalso({
      rotas: [
        rotaGuia(completa),
        {
          metodo: "POST",
          caminho: /guia-obra\/41\/entrega$/,
          responder: () => ({ status: 201, corpo: { dados: { assinadoEm: "2026-12-23T16:40:00-03:00", usuario: "Ana Souza" } } }),
        },
      ],
    });
    render(<GuiaObra idServidor={41} />);
    await screen.findByText("Guia da obra #0148");
    tracar(area());
    await userEvent.click(screen.getByRole("button", { name: "Assinar" }));
    expect(screen.getByText(/não pode ser desfeita/)).toBeInTheDocument();
    expect(s.pedidos.filter((p) => p.metodo === "POST")).toHaveLength(0);
    await userEvent.dblClick(screen.getByRole("button", { name: "Confirmar entrega" }));
    expect(await screen.findByText("Entregue em 23/12/2026 16:40")).toBeInTheDocument();
    const posts = s.pedidos.filter((p) => p.metodo === "POST");
    expect(posts).toHaveLength(1);
    expect(posts[0].corpo).toEqual({ assinaturaPng: "QUJD" });
    for (const c of screen.getAllByRole("checkbox")) expect(c).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Assinar" })).not.toBeInTheDocument();
  });

  it("entrega já registrada abre somente leitura", async () => {
    servidorFalso({ rotas: [rotaGuia(() => ({ ...completa(), podeAssinar: false, entrega: { assinadoEm: "2026-12-23T16:40:00-03:00", usuario: "Ana Souza" } }))] });
    render(<GuiaObra idServidor={41} />);
    expect(await screen.findByText("Entregue em 23/12/2026 16:40")).toBeInTheDocument();
    for (const c of screen.getAllByRole("checkbox")) expect(c).toBeDisabled();
    expect(screen.queryByLabelText("Área de assinatura")).not.toBeInTheDocument();
  });

  it("mostra a recusa da API ao confirmar e permite voltar", async () => {
    canvasFalso();
    servidorFalso({
      rotas: [
        rotaGuia(completa),
        { metodo: "POST", caminho: /guia-obra\/41\/entrega$/, responder: () => ({ status: 400, corpo: { mensagem: "Assinatura inválida." } }) },
      ],
    });
    render(<GuiaObra idServidor={41} />);
    await screen.findByText("Guia da obra #0148");
    tracar(area());
    await userEvent.click(screen.getByRole("button", { name: "Assinar" }));
    await userEvent.click(screen.getByRole("button", { name: "Confirmar entrega" }));
    expect(await screen.findByText("Assinatura inválida.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Voltar" }));
    expect(screen.getByLabelText("Área de assinatura")).toBeInTheDocument();
  });
});
