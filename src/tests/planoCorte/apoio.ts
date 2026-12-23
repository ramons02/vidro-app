import type { PecaCorte, PlanoCorte } from "@/lib/planoCorte/tipos";

const marco = (peca: string, medidaCm: string): PecaCorte => ({ itemId: 901, peca, medidaCm, angulo: "45° / 45°" });
const folha = (peca: string, medidaCm: string): PecaCorte => ({ itemId: 901, peca, medidaCm, angulo: "90° / 90°" });

/** Caso de referência do contrato: vão 200 x 120, 4 folhas, Suprema 25, barra 600, serra 0,3. */
export function plano(extra: Partial<PlanoCorte> = {}): PlanoCorte {
  return {
    orcamentoId: 41,
    numero: "#0144",
    cliente: "Ana Paula Lima",
    comprimentoBarraCm: "600.0",
    perdaSerraCm: "0.3",
    linhasUsadas: [{ linha: "Suprema 25", trespasseCm: "3.0", descontoAlturaCm: "4.0" }],
    totalPerfilMetros: "19.92",
    totalBarras: 5,
    grupos: [
      {
        perfil: "Marco Suprema 25",
        cor: "Branco",
        totalPecas: 4,
        totalMetros: "6.40",
        barras: [
          { numero: 1, usadoCm: "520.6", sobraCm: "79.4", pecas: [marco("Marco superior/inferior", "200.0"), marco("Marco superior/inferior", "200.0"), marco("Marco lateral", "120.0")] },
          { numero: 2, usadoCm: "120.0", sobraCm: "480.0", pecas: [marco("Marco lateral", "120.0")] },
        ],
      },
      {
        perfil: "Travessa Suprema 25",
        cor: "Branco",
        totalPecas: 8,
        totalMetros: "4.24",
        barras: [{ numero: 1, usadoCm: "426.1", sobraCm: "173.9", pecas: Array.from({ length: 8 }, () => folha("Travessa", "53.0")) }],
      },
      {
        perfil: "Montante Suprema 25",
        cor: "Branco",
        totalPecas: 8,
        totalMetros: "9.28",
        barras: [
          { numero: 1, usadoCm: "581.2", sobraCm: "18.8", pecas: Array.from({ length: 5 }, () => folha("Montante", "116.0")) },
          { numero: 2, usadoCm: "348.6", sobraCm: "251.4", pecas: Array.from({ length: 3 }, () => folha("Montante", "116.0")) },
        ],
      },
    ],
    pecasForaDaBarra: [],
    avisos: [],
    podeEnviar: true,
    envios: [],
    ...extra,
  };
}

export const rotaPlano = (dados: () => unknown, status = 200, mensagem = "Plano de corte calculado.") => ({
  metodo: "GET",
  caminho: /plano-corte\/41$/,
  responder: () => ({ status, corpo: { mensagem, dados: dados() } }),
});

export const rotaPdf = {
  metodo: "POST",
  caminho: /plano-corte\/41\/pdf$/,
  responder: () => ({ status: 200, corpo: {}, bruto: new Uint8Array([37, 80, 68, 70]), tipo: "application/pdf" }),
};

export const rotaEnvio = {
  metodo: "POST",
  caminho: /plano-corte\/41\/envios$/,
  responder: () => ({ status: 201, corpo: { mensagem: "Envio registrado.", dados: { id: 3, enviadoEm: "2026-12-23T10:15:00-03:00" } } }),
};

export const rotaParametros = (corposRecebidos: unknown[] = [], falha?: { status: number; mensagem: string }) => ({
  metodo: "PUT",
  caminho: /parametros-producao$/,
  responder: (corpo: unknown) => {
    corposRecebidos.push(corpo);
    return falha
      ? { status: falha.status, corpo: { mensagem: falha.mensagem } }
      : { status: 200, corpo: { mensagem: "Parâmetros de corte salvos.", dados: corpo } };
  },
});
