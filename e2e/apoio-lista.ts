import type { Page, Route } from "@playwright/test";
import { respostaErro, respostaOk, simularSessao } from "./apoio";
import { propostaFalsa } from "./apoio-proposta";

type Status = "RASCUNHO" | "ENVIADO" | "APROVADO" | "RECUSADO";

export type ResumoFalso = {
  id: number;
  idLocal: string;
  numero: number;
  numeroFormatado: string;
  clienteNome: string;
  descricao: string;
  valorTotal: string;
  status: Status;
  enviadoEm: string | null;
  decididoEm: string | null;
  assinado: boolean;
  atualizadoEm: string;
};

function resumo(numero: number, cliente: string, status: Status): ResumoFalso {
  return {
    id: 40 + numero,
    idLocal: `00000000-0000-4000-8000-${String(numero).padStart(12, "0")}`,
    numero,
    numeroFormatado: `#${String(numero).padStart(4, "0")}`,
    clienteNome: cliente,
    descricao: `Obra de ${cliente}`,
    valorTotal: "1850.00",
    status,
    enviadoEm: null,
    decididoEm: null,
    assinado: false,
    atualizadoEm: "2026-12-23T10:00:00-03:00",
  };
}

export function listaInicial(): ResumoFalso[] {
  return [
    resumo(150, "João da Silva Sauro de Nomes Compridos Ltda", "RECUSADO"),
    resumo(149, "Carlos Lima", "APROVADO"),
    resumo(148, "Maria Fernandes", "ENVIADO"),
    resumo(147, "Ana Paula", "RASCUNHO"),
  ];
}

const sem = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** API falsa de orçamentos para a lista, a proposta e as decisões. Guarda o que o app pediu. */
export async function simularLista(page: Page, base: ResumoFalso[] = listaInicial()) {
  const estado = { listas: [] as URLSearchParams[], decisoes: [] as string[], base };
  await simularSessao(page);
  await page.route("**/api/orcamentos**", async (rota: Route) => {
    const req = rota.request();
    const url = new URL(req.url());
    const p = url.pathname;
    if (p === "/api/orcamentos" && req.method() === "GET") {
      estado.listas.push(url.searchParams);
      const st = url.searchParams.get("status");
      const busca = sem(url.searchParams.get("busca") ?? "").replace(/^#/, "");
      const pagina = Number(url.searchParams.get("pagina") ?? 0);
      const tamanho = Number(url.searchParams.get("tamanho") ?? 20);
      const todos = estado.base
        .filter((r) => !st || r.status === st)
        .filter((r) => !busca || sem(r.clienteNome).includes(busca) || (/^\d+$/.test(busca) && r.numero === Number(busca)));
      return rota.fulfill(respostaOk("OK", { itens: todos.slice(pagina * tamanho, (pagina + 1) * tamanho), pagina, tamanho, total: todos.length }));
    }
    const m = /^\/api\/orcamentos\/(\d+)\/(aprovar|recusar|proposta)$/.exec(p);
    if (m) {
      const alvo = estado.base.find((r) => r.id === Number(m[1]));
      if (!alvo) return rota.fulfill(respostaErro(404, "Orçamento não encontrado."));
      if (m[2] === "proposta") {
        const pr = propostaFalsa(alvo.status, alvo.status === "RASCUNHO" ? null : "2027-01-07");
        return rota.fulfill(respostaOk("Proposta encontrada.", { ...pr, numeroFormatado: alvo.numeroFormatado, cliente: { nome: alvo.clienteNome } }));
      }
      if (alvo.status !== "ENVIADO") return rota.fulfill(respostaErro(409, "Só orçamento Enviado pode ser aprovado ou recusado."));
      estado.decisoes.push(m[2]);
      alvo.status = m[2] === "aprovar" ? "APROVADO" : "RECUSADO";
      return rota.fulfill(respostaOk(m[2] === "aprovar" ? "Orçamento aprovado." : "Orçamento recusado.", alvo));
    }
    return rota.fulfill(respostaErro(404, `sem rota ${p}`));
  });
  return estado;
}
