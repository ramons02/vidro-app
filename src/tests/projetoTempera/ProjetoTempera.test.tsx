import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ProjetoTempera from "@/components/relatorio/ProjetoTempera";
import * as sessao from "@/lib/auth/sessao";
import { dataHoraBr, mensagemWhatsapp } from "@/lib/projetoTempera/tipos";
import { servidorFalso } from "../orcamento/apoio";
import { grupo, janelaFalsa, peca, projeto, rotaEnvio, rotaPdf, rotaProjeto } from "./apoio";

beforeEach(() => {
  vi.spyOn(sessao, "obterToken").mockReturnValue("jwt");
  Object.assign(URL, { createObjectURL: vi.fn(() => "blob:http://localhost/pdf-1"), revokeObjectURL: vi.fn() });
});
afterEach(() => vi.restoreAllMocks());

const abrir = async (p = projeto(), rotas: ReturnType<typeof rotaProjeto>[] = []) => {
  const s = servidorFalso({ rotas: [rotaProjeto(() => p), ...rotas] });
  render(<ProjetoTempera idServidor={41} />);
  await screen.findByText("Projeto para têmpera #0148");
  return s;
};

describe("Lista de vidros (CA-1, CA-2, FR-013)", () => {
  it("mostra peça, quantidade, medida com vírgula, espessura, tipo, lapidação, furos, área e fornecedor", async () => {
    await abrir();
    const g = screen.getByRole("region", { name: "Vidros BH Têmpera" });
    expect(within(g).getByText("Folha da esquadria")).toBeInTheDocument();
    expect(within(g).getByText("47,0 x 109,0 cm")).toBeInTheDocument();
    expect(within(g).getByText("120,0 x 190,0 cm")).toBeInTheDocument();
    expect(within(g).getAllByText("Temperado incolor 8mm")).toHaveLength(2);
    expect(within(g).getAllByText("Reta")).toHaveLength(2);
    expect(within(g).getAllByText("Sem furos")).toHaveLength(2);
    expect(within(g).getByText("Área do fornecedor: 4,33 m²")).toBeInTheDocument();
    expect(screen.getByText("Área total: 4,33 m²")).toBeInTheDocument();
    expect(screen.getByText("Folgas de vidro usadas: 6,0 x 7,0 cm")).toBeInTheDocument();
  });

  it("mostra furos e observação quando existem", async () => {
    await abrir(projeto({ grupos: [grupo({ pecas: [peca({ lapidacao: "POLIDA", furosQuantidade: 2, furoDiametroMm: "12.0", observacao: "Furos a 10 cm da borda" })] })] }));
    expect(screen.getByText("Polida")).toBeInTheDocument();
    expect(screen.getByText("2 furos de 12,0 mm")).toBeInTheDocument();
    expect(screen.getByText("Furos a 10 cm da borda")).toBeInTheDocument();
  });

  it("agrupa por fornecedor e traz o grupo Sem fornecedor", async () => {
    await abrir(projeto({ grupos: [grupo(), grupo({ fornecedor: null, pecas: [peca({ itemId: 5 })], areaTotalM2: "2.05" })] }));
    expect(screen.getByRole("region", { name: "Vidros BH Têmpera" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Sem fornecedor" })).toBeInTheDocument();
  });

  it("sem vidro temperado mostra a mensagem e desabilita o envio", async () => {
    await abrir(projeto({ grupos: [], areaTotalM2: "0.00", podeEnviar: false }));
    expect(screen.getByText("Este orçamento não tem vidro temperado.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Enviar para a têmpera" })).toBeDisabled();
  });

  it("informa quantos itens ficaram de fora e mostra os avisos e o erro da peça", async () => {
    await abrir(
      projeto({
        itensForaDaTempera: 2,
        avisos: ["Informe as folgas de vidro da linha Gold 30."],
        podeEnviar: false,
        grupos: [grupo({ pecas: [peca({ erro: "Folga maior que a folha" })] })],
      }),
    );
    expect(screen.getByText("2 itens de vidro não temperado ficaram de fora.")).toBeInTheDocument();
    expect(screen.getByText("Informe as folgas de vidro da linha Gold 30.")).toBeInTheDocument();
    expect(screen.getByText("Folga maior que a folha")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Enviar para a têmpera" })).toBeDisabled();
  });

  it("orçamento não aprovado mostra a recusa da API", async () => {
    servidorFalso({ rotas: [rotaProjeto(() => null, 422, "O projeto para têmpera só é gerado para orçamento Aprovado.")] });
    render(<ProjetoTempera idServidor={41} />);
    expect(await screen.findByText("O projeto para têmpera só é gerado para orçamento Aprovado.")).toBeInTheDocument();
  });

  it("sem conexão ao abrir avisa e não chama a API", async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const { spy } = servidorFalso();
    render(<ProjetoTempera idServidor={41} />);
    expect(await screen.findByText("Sem conexão. Conecte-se para ver o projeto para têmpera.")).toBeInTheDocument();
    expect(spy).not.toHaveBeenCalled();
  });

  it("orçamento sem id no servidor pede sincronização", async () => {
    servidorFalso();
    render(<ProjetoTempera idServidor={null} />);
    expect(await screen.findByText("Sincronize o orçamento antes de abrir o projeto para têmpera.")).toBeInTheDocument();
  });
});

describe("Edição de lapidação e furos na aba (CA-2)", () => {
  it("abre o formulário, salva e atualiza a peça na lista", async () => {
    const atual = projeto();
    const salvar = {
      metodo: "PUT",
      caminho: /projeto-tempera\/41\/itens\/902$/,
      responder: () => ({ status: 200, corpo: { mensagem: "Dados do vidro salvos.", dados: peca({ ...AVULSO_POLIDO }) } }),
    };
    servidorFalso({ rotas: [rotaProjeto(() => atual), salvar] });
    render(<ProjetoTempera idServidor={41} />);
    await screen.findByText("Projeto para têmpera #0148");
    const u = userEvent.setup();
    await u.click(screen.getAllByRole("button", { name: "Editar lapidação e furos" })[1]);
    await u.selectOptions(screen.getByLabelText("Lapidação"), "POLIDA");
    await u.click(screen.getByRole("button", { name: "Salvar" }));
    expect(await screen.findByText("Dados do vidro salvos.")).toBeInTheDocument();
    expect(screen.queryByRole("form", { name: "Lapidação e furos" })).not.toBeInTheDocument();
    expect(screen.getByText("Polida")).toBeInTheDocument();
  });
});
const AVULSO_POLIDO = { itemId: 902, peca: "Vidro avulso", quantidade: 1, larguraCm: "120.0", alturaCm: "190.0", areaM2: "2.2800", lapidacao: "POLIDA" as const, descontoVidroLarguraCm: null, descontoVidroAlturaCm: null };

describe("Enviar para a têmpera (CA-3, FR-009, FR-011)", () => {
  async function enviarPor(canal: "PDF" | "WhatsApp") {
    const u = userEvent.setup();
    await u.click(screen.getByRole("button", { name: "Enviar para a têmpera" }));
    await u.click(screen.getByLabelText(canal));
    await u.click(screen.getByRole("button", { name: "Enviar" }));
  }

  it("PDF: gera o arquivo, registra o envio uma vez e mostra no histórico", async () => {
    const { pedidos } = await abrir(projeto(), [rotaPdf as never, rotaEnvio() as never]);
    const clique = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    await enviarPor("PDF");
    expect(await screen.findByText("Envio registrado.")).toBeInTheDocument();
    expect(clique).toHaveBeenCalled();
    const pdf = pedidos.find((p) => p.caminho.endsWith("/pdf"))!;
    expect(pdf.corpo).toEqual({ fornecedorId: 3 });
    expect(JSON.stringify(pdf.cabecalhos)).toContain("Bearer jwt");
    expect(pedidos.filter((p) => p.caminho.endsWith("/envios"))).toHaveLength(1);
    expect(pedidos.find((p) => p.caminho.endsWith("/envios"))?.corpo).toEqual({ fornecedorId: 3, canal: "PDF" });
    const hist = screen.getByRole("region", { name: "Envios registrados" });
    expect(within(hist).getByText(/23\/12\/2026 10:15/)).toBeInTheDocument();
    expect(within(hist).getByText(/Vidros BH Têmpera/)).toBeInTheDocument();
  });

  it("WhatsApp: abre wa.me com a mensagem pronta e registra o envio", async () => {
    const { aba } = janelaFalsa();
    const { pedidos } = await abrir(projeto(), [rotaPdf as never, rotaEnvio() as never]);
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    await enviarPor("WhatsApp");
    await waitFor(() => expect(pedidos.filter((p) => p.caminho.endsWith("/envios"))).toHaveLength(1));
    expect(aba.location.href).toContain("https://wa.me/5531900000000?text=");
    expect(decodeURIComponent(aba.location.href)).toContain("projeto para têmpera do orçamento #0148");
    expect(decodeURIComponent(aba.location.href)).not.toContain("Maria");
    expect(pedidos.find((p) => p.caminho.endsWith("/envios"))?.corpo).toEqual({ fornecedorId: 3, canal: "WHATSAPP" });
  });

  it("WhatsApp indisponível para grupo sem fornecedor", async () => {
    await abrir(projeto({ grupos: [grupo({ fornecedor: null })] }));
    const u = userEvent.setup();
    await u.click(screen.getByRole("button", { name: "Enviar para a têmpera" }));
    expect(screen.getByLabelText("WhatsApp")).toBeDisabled();
    expect(screen.getByText("O fornecedor não tem WhatsApp cadastrado.")).toBeInTheDocument();
  });

  it("sem conexão mostra o aviso, não chama a API e mantém a escolha", async () => {
    const { spy } = await abrir();
    const u = userEvent.setup();
    await u.click(screen.getByRole("button", { name: "Enviar para a têmpera" }));
    await u.click(screen.getByLabelText("WhatsApp"));
    spy.mockClear();
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    await u.click(screen.getByRole("button", { name: "Enviar" }));
    expect(screen.getByText("Sem conexão. Conecte-se para enviar.")).toBeInTheDocument();
    expect(spy).not.toHaveBeenCalled();
    expect(screen.getByLabelText("WhatsApp")).toBeChecked();
  });

  it("duplo toque e botão desabilitado durante o envio: um registro só", async () => {
    const { pedidos } = await abrir(projeto(), [rotaPdf as never, rotaEnvio() as never]);
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const u = userEvent.setup();
    await u.click(screen.getByRole("button", { name: "Enviar para a têmpera" }));
    await u.dblClick(screen.getByRole("button", { name: "Enviar" }));
    await screen.findByText("Envio registrado.");
    expect(pedidos.filter((p) => p.caminho.endsWith("/envios"))).toHaveLength(1);
  });

  it("falha na geração do PDF mostra a mensagem e não registra envio", async () => {
    const falha = { metodo: "POST", caminho: /projeto-tempera\/41\/pdf$/, responder: () => ({ status: 500, corpo: { mensagem: "x" } }) };
    const { pedidos } = await abrir(projeto(), [falha as never, rotaEnvio() as never]);
    await enviarPor("PDF");
    expect(await screen.findByText("Não foi possível concluir agora. Tente novamente.")).toBeInTheDocument();
    expect(pedidos.filter((p) => p.caminho.endsWith("/envios"))).toHaveLength(0);
  });

  it("recusa do registro mostra a mensagem da API", async () => {
    const recusa = { metodo: "POST", caminho: /projeto-tempera\/41\/envios$/, responder: () => ({ status: 422, corpo: { mensagem: "Há pendências no projeto para têmpera." } }) };
    await abrir(projeto(), [rotaPdf as never, recusa as never]);
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    await enviarPor("PDF");
    expect(await screen.findByText("Há pendências no projeto para têmpera.")).toBeInTheDocument();
  });
});

describe("Folgas guardadas (FR-015)", () => {
  const rotaFolgas = (status: number, mensagem: string, dados: unknown = null) => ({
    metodo: "POST",
    caminho: /projeto-tempera\/41\/atualizar-folgas$/,
    responder: () => ({ status, corpo: { mensagem, dados } }),
  });

  it("Atualizar folgas da linha troca a lista pelo resultado", async () => {
    const nova = projeto({ grupos: [grupo({ pecas: [peca({ larguraCm: "46.0", descontoVidroLarguraCm: "7.0" })] })] });
    servidorFalso({ rotas: [rotaProjeto(() => projeto()), rotaFolgas(200, "Folgas atualizadas.", nova) as never] });
    render(<ProjetoTempera idServidor={41} />);
    await screen.findByText("Projeto para têmpera #0148");
    await userEvent.click(screen.getByRole("button", { name: "Atualizar folgas da linha" }));
    expect(await screen.findByText("Folgas atualizadas.")).toBeInTheDocument();
    expect(screen.getByText("46,0 x 109,0 cm")).toBeInTheDocument();
  });

  it("depois de um envio o botão fica desabilitado com a explicação", async () => {
    await abrir(projeto({ envios: [{ id: 7, canal: "PDF", fornecedor: "Vidros BH Têmpera", enviadoEm: "2026-12-23T10:15:00-03:00" }] }));
    expect(screen.getByRole("button", { name: "Atualizar folgas da linha" })).toBeDisabled();
    expect(screen.getByText("Há envio registrado; as folgas não podem mais ser atualizadas.")).toBeInTheDocument();
  });

  it("409 da API mostra a mensagem", async () => {
    servidorFalso({ rotas: [rotaProjeto(() => projeto()), rotaFolgas(409, "Há envio registrado; as folgas não podem mais ser atualizadas.") as never] });
    render(<ProjetoTempera idServidor={41} />);
    await screen.findByText("Projeto para têmpera #0148");
    await userEvent.click(screen.getByRole("button", { name: "Atualizar folgas da linha" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Há envio registrado; as folgas não podem mais ser atualizadas.");
  });

  it("422 de linha sem folgas mostra a mensagem", async () => {
    servidorFalso({ rotas: [rotaProjeto(() => projeto()), rotaFolgas(422, "Informe as folgas de vidro da linha Gold 30.") as never] });
    render(<ProjetoTempera idServidor={41} />);
    await screen.findByText("Projeto para têmpera #0148");
    await userEvent.click(screen.getByRole("button", { name: "Atualizar folgas da linha" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Informe as folgas de vidro da linha Gold 30.");
  });
});

describe("Formatos (FR-013)", () => {
  it("data e hora em dd/mm/aaaa no horário de Brasília", () => {
    expect(dataHoraBr("2026-12-23T10:15:00-03:00")).toBe("23/12/2026 10:15");
    expect(dataHoraBr("2026-12-23T13:15:00Z")).toBe("23/12/2026 10:15");
  });
  it("mensagem do WhatsApp sem dados do cliente", () => {
    const t = mensagemWhatsapp(projeto(), grupo());
    expect(t).toBe("Olá! Segue o projeto para têmpera do orçamento #0148 da Arte Vidros: 5 peças, 4,33 m².");
  });
});
