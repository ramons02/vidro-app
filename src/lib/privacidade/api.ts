import { executarRecurso, type Resultado } from "@/lib/recurso";

export type { Resultado };

export type FasePrivacidade = "EXPANDIDO" | "PREENCHIDO" | "VERIFICADO" | "CONTRAIDO";

/** `GET /api/privacidade/situacao`: só contagens e o identificador da chave, nunca valores (HU-32, contracts/privacidade.md). */
export type SituacaoPrivacidade = {
  idChave: string;
  valoresPorChave: Record<string, number>;
  fase: FasePrivacidade;
  pendentesMigracao: number;
  solicitacoesAbertas: number;
};

export type TipoSolicitacao = "ACESSO" | "CORRECAO" | "ELIMINACAO";
export type TitularTipo = "CLIENTE" | "FORNECEDOR";

export type Solicitacao = {
  id: number;
  tipo: TipoSolicitacao;
  titularTipo: TitularTipo | "USUARIO";
  titularId: number;
  recebidaEm: string;
  atendidaEm?: string | null;
  /** 15 dias a partir de `recebidaEm`; zero ou negativo quando venceu. */
  diasRestantes: number;
};

export type PedidoNovo = { tipo: TipoSolicitacao; titularTipo: TitularTipo; titularId: number; recebidaEm: string };

/** Relatório de acesso do titular: ids, datas, valores e situação, sem texto de outros titulares. */
export type RelatorioTitular = {
  cadastro: Record<string, unknown>;
  orcamentos: Record<string, unknown>[];
  agendamentos: Record<string, unknown>[];
  contratos: Record<string, unknown>[];
  recibos: Record<string, unknown>[];
  lancamentos: Record<string, unknown>[];
};

export type ResultadoEliminacao = { resultado: "ELIMINADO" | "ANONIMIZADO"; reterAte?: string | null };

export const ROTULO_TIPO: Record<TipoSolicitacao, string> = { ACESSO: "Acesso", CORRECAO: "Correção", ELIMINACAO: "Eliminação" };
export const ROTULO_TITULAR: Record<string, string> = { CLIENTE: "Cliente", FORNECEDOR: "Fornecedor", USUARIO: "Usuário" };
export const ROTULO_FASE: Record<FasePrivacidade, string> = {
  EXPANDIDO: "Expandido (gravando nos dois formatos)",
  PREENCHIDO: "Preenchido (dados antigos cifrados)",
  VERIFICADO: "Verificado (sem divergência)",
  CONTRAIDO: "Contraído (somente cifrado)",
};

export const PALAVRA_ELIMINACAO = "ELIMINAR";

export const MSG_PRIVACIDADE = {
  semConexao: "Esta ação precisa de conexão.",
  erro: "Não foi possível concluir agora. Tente novamente.",
  carregar: "Não foi possível carregar a privacidade. Tente novamente.",
  confirmacao: `Digite ${PALAVRA_ELIMINACAO} para confirmar.`,
  titular: "Escolha o titular (cliente ou fornecedor).",
  data: "Informe a data em que o pedido foi recebido.",
  semPedidos: "Nenhum pedido em aberto.",
} as const;

const textos = { semConexao: MSG_PRIVACIDADE.semConexao, falhaGenerica: MSG_PRIVACIDADE.erro };

function chamar<T>(base: string, caminho: string, init: RequestInit = {}) {
  return executarRecurso<T>(base, caminho, init, textos);
}

export const situacaoPrivacidade = () => chamar<SituacaoPrivacidade>("/api/privacidade", "/situacao");
export const listarSolicitacoes = () => chamar<Solicitacao[]>("/api/privacidade", "/solicitacoes");
export const registrarSolicitacao = (p: PedidoNovo) =>
  chamar<Solicitacao>("/api/privacidade", "/solicitacoes", { method: "POST", body: JSON.stringify(p) });

/** Base da rota do titular: `clientes` ou `fornecedores`. */
function base(t: TitularTipo) {
  return t === "CLIENTE" ? "/api/clientes" : "/api/fornecedores";
}

/** Relatório de acesso (FR-018). A resposta não é guardada: o app só a mostra e a entrega em arquivo. */
export const dadosDoTitular = (t: TitularTipo, id: number) => chamar<RelatorioTitular>(base(t), `/${id}/dados-do-titular`);

/** Eliminação com confirmação digitada (FR-020). Sem vínculo apaga; com vínculo anonimiza e informa até quando retém. */
export const eliminarTitular = (t: TitularTipo, id: number, recebidaEm: string) =>
  chamar<ResultadoEliminacao>(base(t), `/${id}/eliminacao`, {
    method: "POST",
    body: JSON.stringify({ confirmacao: PALAVRA_ELIMINACAO, recebidaEm }),
  });
