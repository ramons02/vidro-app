import type { Page } from "@playwright/test";
import { respostaErro, respostaOk, simularSessao } from "./apoio";

export type Tip = {
  id: number;
  nome: string;
  categoria: "VIDRO_TEMPERADO" | "VIDRO_COMUM" | "ALUMINIO";
  folhas: number;
  modelo: "JANELA" | "PORTA" | "BOX" | "VIDRO_FIXO";
  propria: boolean;
  linhaAluminioId: number | null;
  linhaAluminioNome: string | null;
  trespasseCm: string | null;
  descontoAlturaCm: string | null;
  meiaEsquadria: boolean | null;
  ativo: boolean;
  dataHoraCriacao: string;
};

export type Lin = {
  id: number;
  nome: string;
  precoMetro: string;
  trespasseCm: string;
  descontoAlturaCm: string;
  ativo: boolean;
  dataHoraCriacao: string;
  dataHoraAtualizacao: string;
};

export type EstadoTip = { tipologias: Tip[]; linhas: Lin[]; proximoId: number; corpos: unknown[]; chamadasLista: number };

const AGORA = "2026-12-23T10:00:00-03:00";

export function tip(id: number, nome: string, extra: Partial<Tip> = {}): Tip {
  return {
    id,
    nome,
    categoria: "VIDRO_TEMPERADO",
    folhas: 2,
    modelo: "JANELA",
    propria: false,
    linhaAluminioId: null,
    linhaAluminioNome: null,
    trespasseCm: null,
    descontoAlturaCm: null,
    meiaEsquadria: null,
    ativo: true,
    dataHoraCriacao: AGORA,
    ...extra,
  };
}

export function lin(id: number, nome: string, p = "38.00", t = "3.0", d = "4.0", ativo = true): Lin {
  return { id, nome, precoMetro: p, trespasseCm: t, descontoAlturaCm: d, ativo, dataHoraCriacao: AGORA, dataHoraAtualizacao: AGORA };
}

export const AMOSTRA: Tip[] = [
  tip(1, "Box frontal", { folhas: 2, modelo: "BOX" }),
  tip(2, "Box de canto", { folhas: 3, modelo: "BOX" }),
  tip(3, "Porta pivotante", { folhas: 1, modelo: "PORTA" }),
  tip(4, "Porta de correr 2 folhas", { folhas: 2, modelo: "PORTA" }),
  tip(5, "Sacada 6 folhas", { folhas: 6, modelo: "JANELA" }),
  tip(6, "Guarda-corpo", { folhas: 3, modelo: "VIDRO_FIXO" }),
  tip(7, "Espelho lapidado", { categoria: "VIDRO_COMUM", folhas: 1, modelo: "VIDRO_FIXO" }),
  tip(8, "Tampo de mesa", { categoria: "VIDRO_COMUM", folhas: 1, modelo: "VIDRO_FIXO" }),
  tip(9, "Janela 2 folhas", { categoria: "ALUMINIO", folhas: 2, modelo: "JANELA", meiaEsquadria: true }),
  tip(10, "Janela 4 folhas", { categoria: "ALUMINIO", folhas: 4, modelo: "JANELA", meiaEsquadria: true }),
  tip(11, "Porta de correr", { categoria: "ALUMINIO", folhas: 2, modelo: "PORTA", meiaEsquadria: true }),
  tip(12, "Maxim-ar", { categoria: "ALUMINIO", folhas: 1, modelo: "JANELA", meiaEsquadria: true }),
];

/** API falsa de tipologias e linhas, com sessão falsa. Nenhuma chamada sai para a API real. */
export async function simularTipologias(page: Page, e: EstadoTip) {
  await simularSessao(page);
  await page.route("**/api/linhas-aluminio**", (rota) => rota.fulfill(respostaOk("Linhas listadas.", e.linhas)));
  await page.route("**/api/tipologias**", async (rota) => {
    const req = rota.request();
    const caminho = new URL(req.url()).pathname;
    if (req.method() === "GET" && caminho === "/api/tipologias") {
      e.chamadasLista++;
      const ativas = e.tipologias.filter((t) => t.ativo);
      return rota.fulfill(respostaOk("Tipologias listadas.", [...ativas.filter((t) => t.propria).reverse(), ...ativas.filter((t) => !t.propria)]));
    }
    if (req.method() === "POST" && caminho === "/api/tipologias") {
      const b = JSON.parse(req.postData() ?? "{}");
      e.corpos.push(b);
      if (!String(b.nome ?? "").trim()) {
        return rota.fulfill(respostaErro(400, "Informe o nome da tipologia.", [{ campo: "nome", mensagem: "Informe o nome da tipologia." }]));
      }
      if (e.tipologias.some((t) => t.ativo && t.nome.toLowerCase() === String(b.nome).trim().toLowerCase())) {
        return rota.fulfill(respostaErro(422, "Já existe uma tipologia com esse nome.", [{ campo: "nome", mensagem: "Já existe uma tipologia com esse nome." }]));
      }
      const alu = b.categoria === "ALUMINIO";
      const linha = alu ? e.linhas.find((l) => l.id === b.linhaAluminioId) : undefined;
      const nova = tip(e.proximoId++, String(b.nome).trim(), {
        categoria: b.categoria,
        folhas: b.folhas,
        modelo: b.modelo,
        propria: true,
        linhaAluminioId: alu ? b.linhaAluminioId : null,
        linhaAluminioNome: linha?.nome ?? null,
        trespasseCm: alu ? b.trespasseCm : null,
        descontoAlturaCm: alu ? b.descontoAlturaCm : null,
        meiaEsquadria: alu ? b.meiaEsquadria : null,
      });
      e.tipologias.push(nova);
      return rota.fulfill(respostaOk("Tipologia cadastrada.", nova, 201));
    }
    const m = caminho.match(/^\/api\/tipologias\/(\d+)$/);
    const alvo = m && e.tipologias.find((x) => x.id === Number(m[1]) && x.ativo);
    if (m && req.method() === "DELETE") {
      if (!alvo) return rota.fulfill(respostaErro(404, "Tipologia não encontrada."));
      if (!alvo.propria) return rota.fulfill(respostaErro(422, "Tipologias da biblioteca não podem ser excluídas."));
      alvo.ativo = false;
      return rota.fulfill(respostaOk("Tipologia excluída.", null));
    }
    return rota.fulfill(respostaErro(405, "Método não permitido."));
  });
}
