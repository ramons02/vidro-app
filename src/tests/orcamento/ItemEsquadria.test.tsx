import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import EditorOrcamento from "@/components/orcamento/EditorOrcamento";
import * as sessao from "@/lib/auth/sessao";
import { gravarRascunho, lerRascunho, novoRascunho } from "@/lib/orcamentos/local";
import type { ItemLocal, OrcamentoLocal } from "@/lib/orcamentos/tipos";
import { dto, semearCopias, semearParametros, servidorFalso } from "./apoio";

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

const desligarRede = () => vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);

function semear(item: Partial<ItemLocal> = {}, extra: Partial<OrcamentoLocal> = {}): OrcamentoLocal {
  semearCopias();
  semearParametros();
  const o = novoRascunho({
    clienteId: 12,
    clienteNome: "Maria Fernandes",
    descricao: "Janela da sala",
    percentualInstalacao: "15",
    validadeDias: "15",
    item: { materialId: 2, larguraCm: "200,0", alturaCm: "120,0", quantidade: "1" },
  });
  const r = { ...o, ...extra, itens: [{ ...o.itens[0], ...item }] };
  gravarRascunho(r);
  return r;
}

const esquadria = (extra: Partial<NonNullable<ItemLocal["esquadria"]>> = {}) => ({
  tipo: "ESQUADRIA" as const,
  esquadria: { tipologiaId: 7, linhaId: 2, corId: 1, ...extra },
});

async function abrir(o: OrcamentoLocal) {
  render(<EditorOrcamento referencia={o.idLocal} />);
  await screen.findByText("Item 1");
}

const resumo = () => screen.getByLabelText("Resumo do orçamento");
const item1 = () => screen.getByLabelText("Item 1");

describe("Item de esquadria (CA-1)", () => {
  it("ao escolher Esquadria de alumínio aparecem tipologia, linha do perfil, cor e vidro", async () => {
    desligarRede();
    const o = semear();
    await abrir(o);
    expect(screen.queryByLabelText("Tipologia")).toBeNull();
    await userEvent.selectOptions(screen.getByLabelText("Tipo do item"), "Esquadria de alumínio");
    expect(await screen.findByLabelText("Tipologia")).toBeInTheDocument();
    expect(screen.getByLabelText("Linha do perfil")).toBeInTheDocument();
    expect(screen.getByLabelText("Cor")).toBeInTheDocument();
    expect(screen.getByLabelText("Vidro")).toBeInTheDocument();
    expect(screen.getByLabelText("Largura (cm)")).toBeInTheDocument();
  });

  it("a escolha só lista tipologias de alumínio, linhas ativas e as quatro cores", async () => {
    desligarRede();
    await abrir(semear(esquadria()));
    const tip = screen.getByLabelText("Tipologia");
    expect(within(tip).getByRole("option", { name: "Janela 4 folhas" })).toBeInTheDocument();
    expect(within(tip).getByRole("option", { name: "Minha janela" })).toBeInTheDocument();
    expect(within(tip).queryByRole("option", { name: "Box 2 folhas" })).toBeNull();
    const linha = screen.getByLabelText("Linha do perfil");
    expect(within(linha).queryByRole("option", { name: "Linha antiga" })).toBeNull();
    expect(within(linha).getAllByRole("option").map((o) => o.textContent)).toEqual(["Gold 30", "Suprema 25"]);
    expect(within(screen.getByLabelText("Cor")).getAllByRole("option").map((o) => o.textContent)).toEqual([
      "Branco",
      "Preto",
      "Bronze",
      "Natural anodizado",
    ]);
  });

  it("ao trocar para esquadria preenche tipologia, linha e cor padrão e calcula", async () => {
    desligarRede();
    await abrir(semear());
    await userEvent.selectOptions(screen.getByLabelText("Tipo do item"), "Esquadria de alumínio");
    await waitFor(() => expect(screen.getByLabelText("Tipologia")).toHaveDisplayValue("Janela 4 folhas"));
    expect(screen.getByLabelText("Linha do perfil")).toHaveDisplayValue("Suprema 25");
    expect(screen.getByLabelText("Cor")).toHaveDisplayValue("Branco");
    expect(resumo()).toHaveTextContent("Valor dos itensR$ 1.668,96");
  });
});

describe("Lista de corte e valor do item (CA-2 a CA-5, vetor V1)", () => {
  it("200 por 120, Suprema 25, 4 folhas: tabela, 19,92 m, linha, cor e valor do item", async () => {
    desligarRede();
    await abrir(semear(esquadria()));
    const linhas = within(item1()).getAllByRole("row").slice(1);
    expect(linhas).toHaveLength(4);
    expect(linhas[0]).toHaveTextContent("Marco superior/inferior");
    expect(linhas[2]).toHaveTextContent("53,0 cm");
    expect(linhas[3]).toHaveTextContent("116,0 cm");
    expect(within(item1()).getByText("Perfil total")).toBeInTheDocument();
    expect(item1()).toHaveTextContent("19,92 m");
    expect(item1()).toHaveTextContent("Suprema 25");
    expect(item1()).toHaveTextContent("Branco");
    expect(item1()).toHaveTextContent("Vidro R$ 912,00");
    expect(item1()).toHaveTextContent("Perfil R$ 756,96");
    expect(within(item1()).getByText("R$ 1.668,96")).toBeInTheDocument();
    expect(resumo()).toHaveTextContent("Valor dos itensR$ 1.668,96");
    expect(resumo()).toHaveTextContent("Instalação (15%)R$ 250,34");
  });

  it("quantidade 2 dobra as peças da lista e os metros", async () => {
    desligarRede();
    await abrir(semear({ ...esquadria(), quantidade: "2" }));
    const linhas = within(item1()).getAllByRole("row").slice(1);
    expect(linhas[0]).toHaveTextContent("4");
    expect(linhas[2]).toHaveTextContent("16");
    expect(item1()).toHaveTextContent("39,84 m");
  });

  it("altura igual ao desconto da linha mostra a mensagem e não calcula o item (V7)", async () => {
    desligarRede();
    await abrir(semear({ ...esquadria(), alturaCm: "4,0" }));
    expect(screen.getByText("A altura deve ser maior que o desconto da linha (4 cm).")).toBeInTheDocument();
    expect(within(item1()).queryByRole("table")).toBeNull();
    expect(resumo()).toHaveTextContent("Valor dos itensR$ 0,00");
  });
});

describe("Troca de linha, cor e tipologia (CA-6)", () => {
  it("trocar Suprema 25 por Gold 30 recalcula medidas e valor", async () => {
    desligarRede();
    await abrir(semear(esquadria()));
    await userEvent.selectOptions(screen.getByLabelText("Linha do perfil"), "Gold 30");
    const linhas = within(item1()).getAllByRole("row").slice(1);
    expect(linhas[2]).toHaveTextContent("53,5 cm");
    expect(linhas[3]).toHaveTextContent("115,5 cm");
    expect(item1()).toHaveTextContent("Gold 30");
    expect(item1()).toHaveTextContent("Perfil R$ 1.035,84");
    expect(within(item1()).getByText("R$ 1.947,84")).toBeInTheDocument();
    await waitFor(() => expect(lerRascunho(lerRascunhosIds()[0])?.itens[0].esquadria?.linhaId).toBe(3), { timeout: 3000 });
  });

  it("tipologia própria: com a sua linha vale o trespasse e o desconto dela; com outra linha, os da linha", async () => {
    desligarRede();
    await abrir(semear(esquadria({ tipologiaId: 8 })));
    let linhas = within(item1()).getAllByRole("row").slice(1);
    expect(linhas[2]).toHaveTextContent("102,5 cm");
    expect(linhas[3]).toHaveTextContent("116,5 cm");
    await userEvent.selectOptions(screen.getByLabelText("Linha do perfil"), "Gold 30");
    linhas = within(item1()).getAllByRole("row").slice(1);
    expect(linhas[2]).toHaveTextContent("103,5 cm");
    expect(linhas[3]).toHaveTextContent("115,5 cm");
  });

  it("trocar a cor não muda o valor", async () => {
    desligarRede();
    await abrir(semear(esquadria()));
    await userEvent.selectOptions(screen.getByLabelText("Cor"), "Bronze");
    expect(item1()).toHaveTextContent("Bronze");
    expect(within(item1()).getByText("R$ 1.668,96")).toBeInTheDocument();
  });

  it("voltar para vidro descarta os campos de esquadria e a lista de corte some", async () => {
    desligarRede();
    await abrir(semear(esquadria()));
    await userEvent.selectOptions(screen.getByLabelText("Tipo do item"), "Vidro");
    expect(screen.queryByLabelText("Tipologia")).toBeNull();
    expect(within(item1()).queryByRole("table")).toBeNull();
    await waitFor(() => expect(lerRascunho(lerRascunhosIds()[0])?.itens[0].tipo).toBe("VIDRO"), { timeout: 3000 });
    expect(lerRascunho(lerRascunhosIds()[0])?.itens[0].esquadria).toBeUndefined();
    expect(resumo()).toHaveTextContent("Valor dos itensR$ 912,00");
  });
});

describe("Linha, tipologia e cor inativas", () => {
  it("linha inativa mostra o aviso exato e não calcula o valor", async () => {
    desligarRede();
    await abrir(semear(esquadria({ linhaId: 4 })));
    expect(screen.getByText("Linha inativa. Escolha outra linha.")).toBeInTheDocument();
    expect(resumo()).toHaveTextContent("Valor dos itensR$ 0,00");
  });

  it("tipologia que não é de alumínio mostra o aviso exato", async () => {
    desligarRede();
    await abrir(semear(esquadria({ tipologiaId: 9 })));
    expect(screen.getByText("Tipologia inválida. Escolha uma tipologia de alumínio.")).toBeInTheDocument();
  });
});

describe("Uso offline e sincronização (FR-014, FR-010)", () => {
  it("sem conexão calcula com as cópias guardadas no aparelho", async () => {
    desligarRede();
    const { spy } = servidorFalso();
    await abrir(semear(esquadria()));
    expect(resumo()).toHaveTextContent("Valor dos itensR$ 1.668,96");
    expect(spy).not.toHaveBeenCalled();
  });

  it("envia o bloco esquadria sem cortes nem valores e mostra os valores do servidor", async () => {
    const o = semear(esquadria());
    const servidor = dto({ idLocal: o.idLocal, valorItens: "1700.00", valorInstalacao: "255.00", valorTotal: "1955.00" }, [
      {
        tipo: "ESQUADRIA",
        valorItem: "1700.00",
        valorVidro: "912.00",
        esquadria: {
          tipologiaId: 7,
          tipologiaNome: "Janela 4 folhas",
          linhaId: 2,
          linhaNome: "Suprema 25",
          corId: 1,
          corNome: "Branco",
          numFolhas: 4,
          marcoMeiaEsquadria: true,
          precoMetro: "39.50",
          trespasseCm: "3.0",
          descontoAlturaCm: "4.0",
          perfilTotalM: "19.920",
          valorPerfil: "788.00",
          cortes: [
            { ordem: 1, peca: "Marco superior/inferior", perfil: "Marco Suprema 25", quantidade: 2, medidaCm: "200.0", anguloGraus: 45 },
            { ordem: 2, peca: "Marco lateral", perfil: "Marco Suprema 25", quantidade: 2, medidaCm: "120.0", anguloGraus: 45 },
            { ordem: 3, peca: "Folha travessa", perfil: "Travessa Suprema 25", quantidade: 8, medidaCm: "53.0", anguloGraus: 90 },
            { ordem: 4, peca: "Folha montante", perfil: "Montante Suprema 25", quantidade: 8, medidaCm: "116.0", anguloGraus: 90 },
          ],
        },
      },
    ]);
    const { pedidos } = servidorFalso({
      rotas: [{ metodo: "POST", caminho: /orcamentos$/, responder: () => ({ status: 201, corpo: { dados: servidor } }) }],
    });
    await abrir(o);
    expect(await screen.findByText("#0148")).toBeInTheDocument();
    const corpo = pedidos.find((p) => p.metodo === "POST")!.corpo as { itens: Record<string, unknown>[] };
    expect(corpo.itens[0]).toMatchObject({ tipo: "ESQUADRIA", materialId: 2, larguraCm: "200.0", alturaCm: "120.0", quantidade: 1, esquadria: { tipologiaId: 7, linhaId: 2, corId: 1 } });
    expect(JSON.stringify(corpo)).not.toMatch(/cortes|valorPerfil|perfilTotal|valorItem/);
    expect(resumo()).toHaveTextContent("TotalR$ 1.955,00");
    expect(within(item1()).getByText("R$ 1.700,00")).toBeInTheDocument();
    expect(item1()).toHaveTextContent("Perfil R$ 788,00");
  });
});

function lerRascunhosIds(): string[] {
  const lista = JSON.parse(window.localStorage.getItem("vidro-offline:orcamentos") ?? "[]") as { idLocal: string }[];
  return lista.map((o) => o.idLocal);
}
