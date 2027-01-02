import type { OrcamentoDTO, OrcamentoLocal } from "./tipos";

/** Rascunho a partir do orçamento do servidor, para abrir em leitura um orçamento que não está no aparelho. */
export function doServidor(d: OrcamentoDTO): OrcamentoLocal {
  return {
    idLocal: d.idLocal,
    idServidor: d.id,
    versao: d.versao,
    numeroFormatado: d.numeroFormatado,
    status: d.status,
    clienteId: d.clienteId,
    clienteNome: d.clienteNome,
    descricao: d.descricao,
    percentualInstalacao: d.percentualInstalacao,
    validadeDias: String(d.validadeDias),
    desconto: d.desconto && Number(d.desconto) > 0 ? d.desconto.replace(".", ",") : "",
    formaPagamento: d.formaPagamento ?? null,
    solicitarNf: d.solicitarNf === true,
    itens: d.itens.map((i) => ({
      idLocal: `${d.idLocal}-${i.id}`,
      idServidor: i.id,
      tipo: i.tipo,
      ...(i.esquadria ? { esquadria: { tipologiaId: i.esquadria.tipologiaId, linhaId: i.esquadria.linhaId, corId: i.esquadria.corId } } : {}),
      // O nulo do servidor vira campo ausente: item antigo não passa a ser tratado como incompleto.
      ...(i.produto ? { produto: i.produto, modeloPeca: i.modeloPeca, folhas: i.folhas, corFerragem: i.corFerragem } : {}),
      materialId: i.materialId,
      larguraCm: i.larguraCm.replace(".", ","),
      alturaCm: i.alturaCm.replace(".", ","),
      quantidade: String(i.quantidade),
    })),
    sincronizado: true,
    ultimaAlteracao: d.atualizadoEm,
    servidor: d,
  };
}

/**
 * Aplica ao rascunho local a resposta do servidor (número oficial, versão, ids dos itens), sem perder o que foi
 * digitado depois do envio. `sincronizado` só fica verdadeiro se nada mudou desde o horário enviado.
 */
export function mesclarResposta(atual: OrcamentoLocal, dto: OrcamentoDTO, editadoEmEnviado: string, haOutrasPendentes = false): OrcamentoLocal {
  const inalterado = atual.ultimaAlteracao === editadoEmEnviado;
  return {
    ...atual,
    idServidor: dto.id,
    versao: dto.versao,
    numeroFormatado: dto.numeroFormatado,
    status: dto.status,
    itens: inalterado && atual.itens.length === dto.itens.length ? atual.itens.map((it, n) => ({ ...it, idServidor: dto.itens[n].id })) : atual.itens,
    sincronizado: inalterado && !haOutrasPendentes,
    servidor: dto,
  };
}
