import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import EditorOrcamento from "@/components/orcamento/EditorOrcamento";
import * as sessao from "@/lib/auth/sessao";
import { gravarRascunho, lerRascunho, novoRascunho } from "@/lib/orcamentos/local";
import type { OrcamentoLocal } from "@/lib/orcamentos/tipos";
import { cli, CLIENTES, dto, MATERIAIS, semearCopias, servidorFalso } from "./apoio";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));

beforeEach(() => vi.spyOn(sessao, "obterToken").mockReturnValue("jwt"));
afterEach(() => vi.restoreAllMocks());

function semear(extra: Partial<OrcamentoLocal> = {}): OrcamentoLocal {
  semearCopias();
  const o = {
    ...novoRascunho({
      clienteId: 12,
      clienteNome: "Maria Fernandes",
      descricao: "Box de banheiro",
      percentualInstalacao: "15",
      validadeDias: "15",
      item: { materialId: 2, larguraCm: "120,0", alturaCm: "190,0", quantidade: "1", produto: undefined },
    }),
    ...extra,
  };
  gravarRascunho(o);
  return o;
}

const desligarRede = () => vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
const resumo = () => screen.getByLabelText("Resumo do orçamento");
const campo = (nome: string, i = 0) => screen.getAllByLabelText(nome)[i];

async function abrir(o: OrcamentoLocal) {
  render(<EditorOrcamento referencia={o.idLocal} />);
  await screen.findByText("Item 1");
}

describe("Resumo atualizado a cada mudança (CA-4)", () => {
  it("recalcula ao mudar largura, quantidade, vidro e instalação, sem conexão", async () => {
    desligarRede();
    const o = semear();
    await abrir(o);
    expect(resumo()).toHaveTextContent("Valor dos itensR$ 866,40");
    expect(resumo()).toHaveTextContent("Instalação (15%)R$ 129,96");
    expect(resumo()).toHaveTextContent("TotalR$ 996,36");
    await userEvent.clear(campo("Quantidade"));
    await userEvent.type(campo("Quantidade"), "3");
    expect(resumo()).toHaveTextContent("Valor dos itensR$ 2.599,20");
    await userEvent.selectOptions(campo("Vidro"), "Comum incolor 4mm");
    expect(resumo()).toHaveTextContent("Valor dos itensR$ 1.026,00");
    await userEvent.clear(campo("Instalação (%)"));
    await userEvent.type(campo("Instalação (%)"), "10");
    expect(resumo()).toHaveTextContent("Instalação (10%)R$ 102,60");
    expect(resumo()).toHaveTextContent("TotalR$ 1.128,60");
    await userEvent.clear(campo("Largura (cm)"));
    await userEvent.type(campo("Largura (cm)"), "100");
    await userEvent.clear(campo("Altura (cm)"));
    await userEvent.type(campo("Altura (cm)"), "100");
    expect(resumo()).toHaveTextContent("Área total3,00 m²");
  });

  it("item incompleto fica fora do resumo", async () => {
    desligarRede();
    const o = semear();
    await abrir(o);
    await userEvent.click(screen.getByRole("button", { name: "+ Adicionar item" }));
    expect(screen.getByText("Item 2")).toBeInTheDocument();
    expect(resumo()).toHaveTextContent("Valor dos itensR$ 866,40");
  });
});

describe("Itens (CA-3)", () => {
  it("adiciona e remove itens e o último não pode ser removido", async () => {
    desligarRede();
    const o = semear();
    await abrir(o);
    expect(screen.queryByRole("button", { name: "Remover" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "+ Adicionar item" }));
    expect(screen.getAllByRole("button", { name: "Remover" })).toHaveLength(2);
    await userEvent.click(screen.getAllByRole("button", { name: "Remover" })[1]);
    expect(screen.queryByText("Item 2")).toBeNull();
    expect(screen.queryByRole("button", { name: "Remover" })).toBeNull();
  });
});

describe("Rascunho local e sincronização (CA-5, CA-6)", () => {
  it("sem conexão mostra Sem número e Aguardando sincronização e guarda a cada pausa", async () => {
    desligarRede();
    const o = semear();
    await abrir(o);
    expect(screen.getByText("Sem número")).toBeInTheDocument();
    expect(screen.getByText("Aguardando sincronização")).toBeInTheDocument();
    expect(screen.getByText("Rascunho")).toBeInTheDocument();
    await userEvent.clear(campo("Descrição da obra"));
    await userEvent.type(campo("Descrição da obra"), "Box e espelho");
    await waitFor(() => expect(lerRascunho(o.idLocal)?.descricao).toBe("Box e espelho"), { timeout: 3000 });
    expect(screen.getByText("Aguardando sincronização")).toBeInTheDocument();
  });

  it("ao sair da tela guarda na hora, sem esperar a pausa", async () => {
    desligarRede();
    const o = semear();
    render(<EditorOrcamento referencia={o.idLocal} />);
    await screen.findByText("Item 1");
    await userEvent.clear(campo("Descrição da obra"));
    await userEvent.type(campo("Descrição da obra"), "Saí logo");
    cleanupAgora();
    expect(lerRascunho(o.idLocal)?.descricao).toBe("Saí logo");
  });

  it("com conexão envia, mostra o número e some a marca de pendência", async () => {
    const o = semear();
    const { pedidos } = servidorFalso({
      rotas: [{ metodo: "POST", caminho: /orcamentos$/, responder: () => ({ status: 201, corpo: { dados: dto({ idLocal: o.idLocal }) } }) }],
    });
    await abrir(o);
    expect(await screen.findByText("#0148")).toBeInTheDocument();
    expect(screen.queryByText("Aguardando sincronização")).toBeNull();
    expect(pedidos.filter((p) => p.metodo === "POST")).toHaveLength(1);
  });

  it("depois de sincronizar mostra os valores do servidor (preço atualizado)", async () => {
    const o = semear();
    servidorFalso({
      rotas: [
        {
          metodo: "POST",
          caminho: /orcamentos$/,
          responder: () => ({
            status: 201,
            corpo: { dados: dto({ idLocal: o.idLocal, valorItens: "900.00", valorInstalacao: "135.00", valorTotal: "1035.00" }, [{ valorItem: "900.00", vidroPrecoM2: "394.74" }]) },
          }),
        },
      ],
    });
    await abrir(o);
    await screen.findByText("#0148");
    expect(resumo()).toHaveTextContent("TotalR$ 1.035,00");
    expect(within(screen.getByLabelText("Item 1")).getByText("R$ 900,00")).toBeInTheDocument();
  });

  it("volta a conexão: reenvia o rascunho pendente sem duplicar", async () => {
    const o = semear();
    desligarRede();
    const { pedidos } = servidorFalso({
      rotas: [{ metodo: "POST", caminho: /orcamentos$/, responder: () => ({ status: 201, corpo: { dados: dto({ idLocal: o.idLocal }) } }) }],
    });
    await abrir(o);
    expect(pedidos).toHaveLength(0);
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    expect(await screen.findByText("#0148")).toBeInTheDocument();
    expect(pedidos.filter((p) => p.metodo === "POST")).toHaveLength(1);
  });

  it("conflito de versão reenvia pela fila, avisa e mantém as alterações (FR-025)", async () => {
    const o = semear({ idServidor: 41, versao: 1, numeroFormatado: "#0148" });
    servidorFalso({
      rotas: [
        {
          metodo: "PUT",
          caminho: /orcamentos\/41$/,
          responder: () => ({ status: 409, corpo: { mensagem: "O orçamento foi alterado em outro aparelho.", dados: dto({ versao: 4 }) } }),
        },
        {
          metodo: "POST",
          caminho: /sincronizacao\/operacoes$/,
          responder: (corpo) => {
            const op = (corpo as { operacoes: { chave: string }[] }).operacoes[0];
            const resultado = { chave: op.chave, resultado: "APLICADA_COM_AVISO", orcamentoId: 41, numeroFormatado: "#0148", versao: 5, valorTotal: "996.36", totalMudou: false, mensagem: "Esta alteração substituiu uma mais antiga feita em outro aparelho.", orcamento: dto({ versao: 5 }), clienteId: null };
            return { status: 200, corpo: { dados: [resultado] } };
          },
        },
      ],
    });
    await abrir(o);
    expect(await screen.findByText("O orçamento foi alterado em outro aparelho. Suas alterações foram mantidas.")).toBeInTheDocument();
    expect(lerRascunho(o.idLocal)?.versao).toBe(5);
  });

  it("recusa do servidor aparece como mensagem e o rascunho continua guardado", async () => {
    const o = semear();
    servidorFalso({
      rotas: [{ metodo: "POST", caminho: /orcamentos$/, responder: () => ({ status: 422, corpo: { mensagem: "Escolha o cliente." } }) }],
    });
    await abrir(o);
    expect(await screen.findByText("Escolha o cliente.")).toBeInTheDocument();
    expect(lerRascunho(o.idLocal)?.sincronizado).toBe(false);
  });
});

describe("Cliente e material inativos, e leitura", () => {
  it("cliente inativo mostra o aviso e o rascunho não é enviado", async () => {
    semearCopias([...CLIENTES, cli(30, "Fora de uso", { ativo: false })], MATERIAIS);
    const o = semear({ clienteId: 30, clienteNome: "Fora de uso" });
    semearCopias([...CLIENTES, cli(30, "Fora de uso", { ativo: false })], MATERIAIS);
    const { pedidos } = servidorFalso({ clientes: [...CLIENTES, cli(30, "Fora de uso", { ativo: false })] });
    await abrir(o);
    expect(await screen.findByText("Cliente inativo")).toBeInTheDocument();
    expect(pedidos).toHaveLength(0);
    expect(screen.getByText("Aguardando sincronização")).toBeInTheDocument();
  });

  it("material inativo mostra o aviso exato e bloqueia o envio até a troca", async () => {
    const o = semear();
    gravarRascunho({ ...o, itens: [{ ...o.itens[0], materialId: 4 }] });
    const { pedidos } = servidorFalso();
    await abrir(lerRascunho(o.idLocal)!);
    expect(await screen.findByText("Material inativo. Escolha outro tipo de vidro.")).toBeInTheDocument();
    expect(pedidos).toHaveLength(0);
  });

  it("orçamento enviado abre somente para leitura", async () => {
    const o = semear({ status: "ENVIADO", idServidor: 41, versao: 3, numeroFormatado: "#0148", sincronizado: true });
    servidorFalso();
    await abrir(o);
    expect(screen.getByText("Enviado")).toBeInTheDocument();
    expect(campo("Largura (cm)")).toBeDisabled();
    expect(campo("Descrição da obra")).toBeDisabled();
    expect(screen.queryByRole("button", { name: "+ Adicionar item" })).toBeNull();
    expect(screen.getByText("Orçamento enviado não pode ser alterado.")).toBeInTheDocument();
  });
});

import { cleanup } from "@testing-library/react";
/** Desmonta a tela como a navegação faz ao sair. */
function cleanupAgora() {
  cleanup();
}
