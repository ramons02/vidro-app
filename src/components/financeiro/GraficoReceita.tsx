import { mesBr, moeda } from "@/lib/financeiro/formato";
import type { ReceitaMes } from "@/lib/financeiro/tipos";
import { escalar } from "@/lib/decimal";

/** Largura da barra em porcentagem do maior mês, só para o desenho; o valor exibido é o texto da API. */
function largura(valor: string, maior: bigint): number {
  if (maior <= BigInt(0)) return 0;
  const v = escalar(valor, 2);
  if (v <= BigInt(0)) return 0;
  return Math.max(2, Number((v * BigInt(100)) / maior));
}

/** Receita realizada do mês atual e dos 5 anteriores, com o valor de cada mês (CA-2). */
export default function GraficoReceita({ meses }: { meses: ReceitaMes[] }) {
  const maior = meses.reduce((m, x) => {
    const v = escalar(x.receita, 2);
    return v > m ? v : m;
  }, BigInt(0));
  return (
    <div className="card grafico" role="group" aria-label="Receita dos últimos 6 meses">
      <h3>Receita dos últimos 6 meses</h3>
      <ul className="grafico-lista">
        {meses.map((m) => (
          <li key={m.mes} className="grafico-linha">
            <span className="grafico-mes">{mesBr(m.mes)}</span>
            <span className="grafico-trilho" aria-hidden="true">
              <span className="grafico-barra" style={{ width: `${largura(m.receita, maior)}%` }} />
            </span>
            <span className="grafico-valor">{moeda(m.receita)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
