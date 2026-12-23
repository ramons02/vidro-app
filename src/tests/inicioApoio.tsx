import { vi } from "vitest";
import * as sessao from "@/lib/auth/sessao";
import type { ResumoInicio } from "@/lib/inicio/tipos";
import { servidorFalso } from "./orcamento/apoio";

export const RESUMO: ResumoInicio = {
  usuarioNome: "Paulo Exemplo",
  mesReferencia: "2026-12",
  indicadores: { aprovadoNoMes: "38450.00", orcamentosAbertos: 9, aReceber: "11200.00", obrasEmAndamento: 4 },
  ultimosOrcamentos: [
    { id: 48, numeroFormatado: "#0148", clienteNome: "Maria Exemplo", descricao: "Box de banheiro 1,20 x 1,90", status: "APROVADO", valorTotal: "1850.00" },
    { id: 47, numeroFormatado: "#0147", clienteNome: "Carlos Lima", descricao: "Janela de correr", status: "ENVIADO", valorTotal: "920.50" },
    { id: 46, numeroFormatado: "#0146", clienteNome: "Ana Souza", descricao: "Porta de vidro", status: "RASCUNHO", valorTotal: "0.00" },
    { id: 45, numeroFormatado: "#0145", clienteNome: "Rui Alves", descricao: "Espelho", status: "RECUSADO", valorTotal: "300.00" },
  ],
  proximosCompromissos: [
    { id: 5, tipo: "MEDICAO", clienteNome: "Maria Exemplo", dataHora: "2026-12-23T14:00:00-03:00" },
    { id: 6, tipo: "INSTALACAO", clienteNome: "Carlos Lima", dataHora: "2026-12-24T08:30:00-03:00" },
    { id: 7, tipo: "MEDICAO", clienteNome: "Ana Souza", dataHora: "2026-12-25T10:00:00-03:00" },
  ],
  geradoEm: "2026-12-23T10:15:00-03:00",
};

export const RESUMO_VAZIO: ResumoInicio = {
  usuarioNome: "Paulo Exemplo",
  mesReferencia: "2026-12",
  indicadores: { aprovadoNoMes: "0.00", orcamentosAbertos: 0, aReceber: "0.00", obrasEmAndamento: 0 },
  ultimosOrcamentos: [],
  proximosCompromissos: [],
  geradoEm: "2026-12-23T10:15:00-03:00",
};

export function entrarComoPaulo() {
  sessao.reiniciarParaTeste();
  sessao.iniciarSessao({
    tokenAcesso: "t",
    expiraEm: new Date(Date.now() + 900000).toISOString(),
    senhaProvisoria: false,
    usuario: { id: 1, nome: "Paulo Exemplo", email: "paulo@exemplo.com.br", perfil: "ADMIN" },
  });
  vi.spyOn(sessao, "obterToken").mockReturnValue("jwt");
}

/** API falsa do Início: devolve o resumo pedido, com status e mensagem opcionais. */
export function servidorInicio(resposta: () => { status: number; corpo: unknown }) {
  return servidorFalso({
    rotas: [{ metodo: "GET", caminho: /\/api\/inicio$/, responder: resposta }],
  });
}

export function chamadasInicio(s: ReturnType<typeof servidorFalso>): number {
  return s.pedidos.filter((p) => p.caminho === "/api/inicio").length;
}
