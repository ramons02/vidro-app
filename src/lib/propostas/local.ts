import { formatarDecimal } from "@/lib/decimal";
import { lerMedidaCalc } from "@/lib/calculadora/entrada";
import type { Material } from "@/lib/materiais/api";
import type { Parametros } from "@/lib/orcamentos/parametros";
import { lerPercentual } from "@/lib/orcamentos/entrada";
import { montarResumo } from "@/lib/orcamentos/resumo";
import { descricaoProduto } from "@/lib/orcamentos/produtos";
import type { OrcamentoLocal } from "@/lib/orcamentos/tipos";
import { dataBr, type ItemProposta, type PropostaView } from "./tipos";

/** "120,0" ou "120.0" vira "120,0": a medida como a proposta a mostra. */
function medida(texto: string, campo: "largura" | "altura"): string {
  const r = lerMedidaCalc(texto, campo);
  return r.ok ? formatarDecimal(r.valor, 1) : texto;
}

/**
 * Folha da proposta montada no aparelho, para ver a proposta sem conexão (HU-13, D9). Depois de sincronizado
 * valem os valores e os nomes que o servidor gravou; antes, o cálculo do aparelho. Não há PDF sem conexão.
 */
export function propostaDoRascunho(o: OrcamentoLocal, materiais: Material[], parametros: Parametros | null, validoAte?: string): PropostaView {
  const srv = o.sincronizado && o.servidor && o.servidor.itens.length === o.itens.length ? o.servidor : null;
  const precoDe = (id: number | null) => (id === null ? null : (materiais.find((m) => m.id === id)?.preco ?? null));
  const resumo = montarResumo(o.itens, o.percentualInstalacao, precoDe, parametros, o.desconto ?? "");
  const itens: ItemProposta[] = [];
  o.itens.forEach((item, i) => {
    const doServidor = srv ? srv.itens[i] : null;
    const valor = doServidor ? doServidor.valorItem : resumo.itens[i].valor;
    if (valor === null) return;
    const vidro = doServidor?.vidroNome ?? materiais.find((m) => m.id === item.materialId)?.nome ?? "";
    const l = medida(item.larguraCm, "largura");
    const a = medida(item.alturaCm, "altura");
    if (item.tipo === "ESQUADRIA") {
      const e = doServidor?.esquadria;
      const tipologia = e?.tipologiaNome ?? parametros?.tipologias.find((t) => t.id === item.esquadria?.tipologiaId)?.nome ?? "";
      const linha = e?.linhaNome ?? parametros?.linhas.find((x) => x.id === item.esquadria?.linhaId)?.nome ?? "";
      const cor = e?.corNome ?? parametros?.cores.find((c) => c.id === item.esquadria?.corId)?.nome ?? "";
      itens.push({ posicao: i + 1, descricao: [tipologia, linha, cor].filter(Boolean).join(", "), detalhe: `Vão ${l} x ${a} cm, vidro ${vidro}`, valor });
    } else if (doServidor ? doServidor.modeloPeca : item.produto && item.modeloPeca) {
      const modelo = (doServidor ? doServidor.modeloPeca : item.modeloPeca) as string;
      const folhas = (doServidor ? doServidor.folhas : item.folhas) ?? 1;
      const cor = doServidor ? doServidor.corFerragem : item.corFerragem;
      itens.push({ posicao: i + 1, descricao: descricaoProduto(modelo, folhas, cor), detalhe: `vidro ${vidro}, ${l} x ${a} cm, ${item.quantidade} un`, valor });
    } else {
      itens.push({ posicao: i + 1, descricao: `Vidro ${vidro}`, detalhe: `${l} x ${a} cm, ${item.quantidade} un`, valor });
    }
  });
  const p = lerPercentual(o.percentualInstalacao);
  const dias = Number(o.validadeDias);
  return {
    numeroFormatado: o.numeroFormatado ?? null,
    status: o.status,
    validadeTexto: validoAte ? `válida até ${dataBr(validoAte)}` : `válida por ${dias} dias a partir do envio`,
    clienteNome: o.clienteNome,
    descricao: o.descricao,
    itens,
    valorItens: srv ? srv.valorItens : resumo.totais.valorItens,
    percentualInstalacao: srv ? srv.percentualInstalacao : p.ok ? p.valor : "0.00",
    valorInstalacao: srv ? srv.valorInstalacao : resumo.totais.instalacao,
    desconto: srv ? (srv.desconto ?? "0.00") : resumo.totais.desconto,
    formaPagamento: srv ? (srv.formaPagamento ?? null) : (o.formaPagamento ?? null),
    valorTotal: srv ? srv.valorTotal : resumo.totais.total,
  };
}
