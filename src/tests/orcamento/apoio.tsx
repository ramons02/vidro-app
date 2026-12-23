import { vi } from "vitest";
import type { Cliente } from "@/lib/clientes/api";
import type { Material } from "@/lib/materiais/api";
import type { LinhaAluminio } from "@/lib/linhas/tipos";
import type { Tipologia } from "@/lib/tipologias/tipos";
import type { ItemDTO, OrcamentoDTO } from "@/lib/orcamentos/tipos";

export function cli(id: number, nome: string, extra: Partial<Cliente> = {}): Cliente {
  return { id, nome, telefone: null, email: null, endereco: null, cidade: null, ativo: true, idLocal: null, ...extra };
}

export function mat(id: number, nome: string, preco: string, extra: Partial<Material> = {}): Material {
  return { id, nome, categoria: "VIDRO", unidade: "M2", preco, precoAtualizadoEm: null, ativo: true, emUso: false, ...extra };
}

export const CLIENTES: Cliente[] = [
  cli(12, "Maria Fernandes"),
  cli(7, "Carlos Lima"),
  cli(9, "Antiga Ltda", { ativo: false }),
];

export const MATERIAIS: Material[] = [
  mat(1, "Comum incolor 4mm", "150.00"),
  mat(2, "Temperado incolor 8mm", "380.00"),
  mat(3, "Espelho 4mm", "450.00"),
  mat(4, "Vidro antigo", "100.00", { ativo: false }),
  mat(5, "Dobradiça", "10.00", { categoria: "FERRAGEM", unidade: "UN" }),
];

export function linha(id: number, nome: string, precoMetro: string, trespasseCm: string, descontoAlturaCm: string, extra: Partial<LinhaAluminio> = {}): LinhaAluminio {
  return { id, nome, precoMetro, trespasseCm, descontoAlturaCm, ativo: true, dataHoraCriacao: "2026-12-01T10:00:00Z", dataHoraAtualizacao: "2026-12-01T10:00:00Z", ...extra };
}

export const LINHAS: LinhaAluminio[] = [
  linha(2, "Suprema 25", "38.00", "3.0", "4.0"),
  linha(3, "Gold 30", "52.00", "3.5", "4.5"),
  linha(4, "Linha antiga", "20.00", "2.0", "3.0", { ativo: false }),
];

export function tip(id: number, nome: string, extra: Partial<Tipologia> = {}): Tipologia {
  return {
    id,
    nome,
    categoria: "ALUMINIO",
    folhas: 4,
    modelo: "JANELA",
    propria: false,
    linhaAluminioId: 2,
    linhaAluminioNome: "Suprema 25",
    trespasseCm: null,
    descontoAlturaCm: null,
    meiaEsquadria: true,
    ativo: true,
    dataHoraCriacao: "2026-12-01T10:00:00Z",
    ...extra,
  };
}

export const TIPOLOGIAS: Tipologia[] = [
  tip(7, "Janela 4 folhas"),
  tip(8, "Minha janela", { propria: true, folhas: 2, trespasseCm: "2.5", descontoAlturaCm: "3.5" }),
  tip(9, "Box 2 folhas", { categoria: "VIDRO_TEMPERADO", modelo: "BOX", folhas: 2, linhaAluminioId: null, linhaAluminioNome: null, meiaEsquadria: null }),
];

export const CORES = [
  { id: 1, nome: "Branco" },
  { id: 2, nome: "Preto" },
  { id: 3, nome: "Bronze" },
  { id: 4, nome: "Natural anodizado" },
];

export function dto(extra: Partial<OrcamentoDTO> = {}, itens: Partial<ItemDTO>[] = [{}]): OrcamentoDTO {
  return {
    id: 41,
    idLocal: "00000000-0000-4000-8000-000000000001",
    numero: 148,
    numeroFormatado: "#0148",
    clienteId: 12,
    clienteNome: "Maria Fernandes",
    descricao: "Box de banheiro",
    status: "RASCUNHO",
    percentualInstalacao: "15.00",
    validadeDias: 15,
    areaTotalM2: "2.2800",
    valorItens: "866.40",
    valorInstalacao: "129.96",
    valorTotal: "996.36",
    versao: 1,
    atualizadoEm: "2026-12-23T10:15:00-03:00",
    congeladoEm: null,
    itens: itens.map((i, n) => ({
      id: 90 + n,
      posicao: n + 1,
      tipo: "VIDRO",
      materialId: 2,
      vidroNome: "Temperado incolor 8mm",
      vidroPrecoM2: "380.00",
      larguraCm: "120.0",
      alturaCm: "190.0",
      quantidade: 1,
      areaM2: "2.2800",
      valorVidro: "866.40",
      valorItem: "866.40",
      ...i,
    })),
    ...extra,
  };
}

type Rota = { metodo: string; caminho: RegExp; responder: (corpo: unknown, url: string) => { status: number; corpo: unknown } };

/** API falsa por mock de rede: materiais, clientes e orçamentos. Guarda os pedidos de orçamento recebidos. */
export function servidorFalso(opcoes: { clientes?: Cliente[]; materiais?: Material[]; linhas?: LinhaAluminio[]; tipologias?: Tipologia[]; rotas?: Rota[] } = {}) {
  const pedidos: { metodo: string; caminho: string; corpo: unknown }[] = [];
  const clientes = opcoes.clientes ?? CLIENTES;
  const materiais = opcoes.materiais ?? MATERIAIS;
  const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async (entrada, init) => {
    const url = new URL(String(entrada), "http://localhost");
    const metodo = (init?.method ?? "GET").toUpperCase();
    const ok = (dados: unknown, status = 200) => new Response(JSON.stringify({ sucesso: true, mensagem: "ok", dados, erros: [] }), { status });
    if (url.pathname === "/api/materiais") return ok(materiais);
    if (url.pathname === "/api/clientes") return ok(clientes);
    if (url.pathname === "/api/linhas-aluminio") return ok(opcoes.linhas ?? LINHAS);
    if (url.pathname === "/api/tipologias") return ok(opcoes.tipologias ?? TIPOLOGIAS);
    if (url.pathname === "/api/cores-aluminio") return ok(CORES);
    const corpo = init?.body ? JSON.parse(String(init.body)) : undefined;
    pedidos.push({ metodo, caminho: url.pathname, corpo });
    const rota = (opcoes.rotas ?? []).find((r) => r.metodo === metodo && r.caminho.test(url.pathname));
    if (!rota) return new Response(JSON.stringify({ sucesso: false, mensagem: "sem rota", erros: [] }), { status: 404 });
    const r = rota.responder(corpo, url.pathname);
    const envelope = r.corpo as { mensagem?: string; dados?: unknown; erros?: unknown[] };
    return new Response(
      JSON.stringify({ sucesso: r.status < 400, mensagem: envelope.mensagem ?? "", dados: envelope.dados ?? null, erros: envelope.erros ?? [] }),
      { status: r.status },
    );
  });
  return { spy, pedidos };
}

/** Grava no aparelho as cópias de clientes e materiais, como a calculadora e a tela de orçamento fazem. */
export function semearCopias(clientes: Cliente[] = CLIENTES, materiais: Material[] = MATERIAIS) {
  const quando = "2026-12-23T10:00:00.000Z";
  window.localStorage.setItem("vidro-offline:materiais", JSON.stringify({ materiais, atualizadoEm: quando }));
  window.localStorage.setItem("vidro-offline:clientes", JSON.stringify({ clientes, atualizadoEm: quando }));
}

/** Grava no aparelho as cópias de linhas, tipologias e cores, como a biblioteca e a tela de orçamento fazem. */
export function semearParametros() {
  window.localStorage.setItem("vidro-offline:tipologias", JSON.stringify(TIPOLOGIAS.filter((t) => t.ativo)));
  window.localStorage.setItem("vidro-offline:linhas", JSON.stringify(LINHAS));
  window.localStorage.setItem("vidro-offline:cores", JSON.stringify({ cores: CORES, atualizadoEm: "2026-12-23T10:00:00.000Z" }));
}
