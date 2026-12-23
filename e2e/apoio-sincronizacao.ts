import type { Page, Route } from "@playwright/test";
import { respostaOk, simularSessao } from "./apoio";
import { CLIENTES, CORES, dto, LINHAS, MATERIAIS, TIPOLOGIAS, type Pedido } from "./apoio-orcamento";

type Orc = { dto: ReturnType<typeof dto>; editadoEm: number };
type Op = { chave: string; tipo: string; idLocal: string; orcamentoId: number | null; versaoBase: number | null; editadoEm: string; clienteIdLocal?: string; dados: Pedido & Record<string, unknown> };

/** Servidor falso compartilhado entre contextos do navegador (dois aparelhos): orçamentos, sincronização e conflito. */
export function criarServidor() {
  const estado = {
    orcamentos: new Map<string, Orc>(),
    respostas: new Map<string, unknown>(),
    clientes: [...CLIENTES] as Record<string, unknown>[],
    proximo: 1,
    proximoCliente: 100,
    lotes: [] as Op[][],
    puts: [] as Pedido[],
    bases: 0,
  };
  const dh = (ms: number) => new Date(ms).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }).replace(",", "");

  function aplicarOp(op: Op) {
    const guardada = estado.respostas.get(op.chave);
    if (guardada) return guardada;
    const base = { chave: op.chave, orcamentoId: null, numeroFormatado: null, versao: null, valorTotal: null, totalMudou: false, mensagem: null, orcamento: null, clienteId: null };
    let r: Record<string, unknown>;
    const editado = new Date(op.editadoEm).getTime();
    if (op.tipo === "CRIAR_CLIENTE") {
      const id = estado.proximoCliente++;
      estado.clientes.push({ id, nome: op.dados.nome, telefone: op.dados.telefone ?? null, email: null, endereco: null, cidade: null, ativo: true, idLocal: op.idLocal });
      r = { ...base, resultado: "APLICADA", clienteId: id };
    } else if (op.tipo === "CRIAR_ORCAMENTO") {
      const existente = estado.orcamentos.get(op.idLocal);
      const clienteId = op.dados.clienteId ?? (estado.clientes.find((c) => c.idLocal === op.clienteIdLocal)?.id as number);
      const orc = existente ?? { dto: dto({ ...op.dados, idLocal: op.idLocal, clienteId } as Pedido, 40 + estado.proximo, estado.proximo++, 1), editadoEm: editado };
      estado.orcamentos.set(op.idLocal, orc);
      r = { ...base, resultado: "APLICADA", orcamentoId: orc.dto.id, numeroFormatado: orc.dto.numeroFormatado, versao: orc.dto.versao, valorTotal: orc.dto.valorTotal, orcamento: orc.dto };
    } else {
      const atual = [...estado.orcamentos.values()].find((o) => o.dto.id === op.orcamentoId || o.dto.idLocal === op.idLocal)!;
      const semConflito = op.versaoBase === atual.dto.versao;
      if (!semConflito && editado <= atual.editadoEm) {
        r = { ...base, resultado: "DESCARTADA_POR_CONFLITO", orcamentoId: atual.dto.id, versao: atual.dto.versao, mensagem: `Este orçamento foi alterado em outro aparelho; foi mantida a alteração mais recente (${dh(atual.editadoEm)}).`, orcamento: atual.dto };
      } else {
        const novo = dto({ ...op.dados, idLocal: atual.dto.idLocal } as Pedido, atual.dto.id, atual.dto.numero, atual.dto.versao + 1);
        estado.orcamentos.set(atual.dto.idLocal, { dto: novo, editadoEm: editado });
        r = { ...base, resultado: semConflito ? "APLICADA" : "APLICADA_COM_AVISO", orcamentoId: novo.id, numeroFormatado: novo.numeroFormatado, versao: novo.versao, valorTotal: novo.valorTotal, mensagem: semConflito ? null : "Esta alteração substituiu uma mais antiga feita em outro aparelho.", orcamento: novo };
      }
    }
    estado.respostas.set(op.chave, r);
    return r;
  }

  async function instalar(page: Page) {
    await simularSessao(page);
    await page.route("**/api/materiais**", (r) => r.fulfill(respostaOk("Materiais listados.", MATERIAIS)));
    await page.route("**/api/clientes**", (r) => r.fulfill(respostaOk("Clientes listados.", estado.clientes)));
    await page.route("**/api/linhas-aluminio**", (r) => r.fulfill(respostaOk("Linhas listadas.", LINHAS)));
    await page.route("**/api/tipologias**", (r) => r.fulfill(respostaOk("Tipologias listadas.", TIPOLOGIAS)));
    await page.route("**/api/cores-aluminio**", (r) => r.fulfill(respostaOk("Cores listadas.", CORES)));
    await page.route("**/api/orcamentos**", async (rota: Route) => {
      const req = rota.request();
      if (req.method() === "POST") {
        const p = req.postDataJSON() as Pedido;
        const existente = estado.orcamentos.get(p.idLocal);
        const orc = existente ?? { dto: dto(p, 40 + estado.proximo, estado.proximo++, 1), editadoEm: Date.now() };
        estado.orcamentos.set(p.idLocal, orc);
        return rota.fulfill(respostaOk("Orçamento criado.", orc.dto, existente ? 200 : 201));
      }
      if (req.method() === "PUT") {
        const p = req.postDataJSON() as Pedido;
        estado.puts.push(p);
        const atual = [...estado.orcamentos.values()].find((o) => new URL(req.url()).pathname.endsWith(`/${o.dto.id}`))!;
        if (p.versao !== atual.dto.versao) return rota.fulfill({ status: 409, json: { sucesso: false, mensagem: "O orçamento foi alterado em outro aparelho.", dados: atual.dto, erros: [] } });
        const novo = dto(p, atual.dto.id, atual.dto.numero, atual.dto.versao + 1);
        estado.orcamentos.set(atual.dto.idLocal, { dto: novo, editadoEm: Date.now() });
        return rota.fulfill(respostaOk("Orçamento salvo.", novo));
      }
      return rota.fulfill({ status: 404, json: { sucesso: false, mensagem: "sem rota", erros: [] } });
    });
    await page.route("**/api/sincronizacao/base**", async (rota) => {
      estado.bases++;
      return rota.fulfill(
        respostaOk("Base de sincronização.", {
          geradaEm: new Date().toISOString(),
          completa: true,
          clientes: estado.clientes.filter((c) => c.ativo).map((c) => ({ id: c.id, nome: c.nome, telefone: c.telefone, endereco: c.endereco, cidade: c.cidade })),
          materiais: MATERIAIS.map((m) => ({ id: m.id, nome: m.nome, categoria: m.categoria, unidade: m.unidade, preco: m.preco, espessuraMm: null, temperado: false })),
          linhas: LINHAS.map((l) => ({ id: l.id, nome: l.nome, precoMetro: l.precoMetro, trespasseCm: l.trespasseCm, descontoAlturaCm: l.descontoAlturaCm })),
          tipologias: TIPOLOGIAS,
          orcamentos: [...estado.orcamentos.values()].map((o) => ({ orcamento: o.dto, editadoEm: new Date(o.editadoEm).toISOString() })),
          removidos: { clientes: [], materiais: [], linhas: [], tipologias: [], orcamentos: [] },
          avisos: [],
        }),
      );
    });
    await page.route("**/api/sincronizacao/operacoes", async (rota) => {
      const corpo = rota.request().postDataJSON() as { operacoes: Op[] };
      estado.lotes.push(corpo.operacoes);
      return rota.fulfill(respostaOk("Sincronização concluída.", corpo.operacoes.map(aplicarOp)));
    });
  }
  return { estado, instalar };
}
