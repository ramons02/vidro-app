import { moeda } from "@/lib/financeiro/formato";
import { valorLongo } from "@/lib/inicio/formatar";
import type { Indicadores as DadosIndicadores } from "@/lib/inicio/tipos";

/** Quatro indicadores em grade 2 por 2 (FR-002, FR-004). Os valores chegam prontos da API: aqui só se exibem. */
export default function Indicadores({ indicadores }: { indicadores: DadosIndicadores }) {
  const itens: { rotulo: string; texto: string }[] = [
    { rotulo: "Aprovado no mês", texto: moeda(indicadores.aprovadoNoMes) },
    { rotulo: "Orçamentos abertos", texto: String(indicadores.orcamentosAbertos) },
    { rotulo: "A receber", texto: moeda(indicadores.aReceber) },
    { rotulo: "Obras em andamento", texto: String(indicadores.obrasEmAndamento) },
  ];
  return (
    <div className="kpis ini-kpis" role="group" aria-label="Indicadores">
      {itens.map((i) => (
        <div key={i.rotulo} className="kpi">
          <small>{i.rotulo}</small>
          <b className={valorLongo(i.texto) ? "kpi-longo" : undefined}>{i.texto}</b>
        </div>
      ))}
    </div>
  );
}
