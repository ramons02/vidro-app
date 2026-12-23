import { formatarDecimal, formatarMoeda } from "@/lib/decimal";
import { MSG_CALC } from "@/lib/calculadora/entrada";
import type { ResultadoVidro } from "@/lib/orcamentos/calculo";

/** Resultado em R$ e m², com separador de milhar. Sem dados válidos, pede para preencher as medidas. */
export default function ResultadoCalculadora({ resultado, precoM2 }: { resultado: ResultadoVidro | null; precoM2: string | null }) {
  if (!resultado || precoM2 === null) {
    return (
      <div className="total" role="status">
        <p className="total-vazio">{MSG_CALC.vazio}</p>
      </div>
    );
  }
  return (
    <div className="total" role="status" aria-live="polite">
      <div>
        <span>Área total</span>
        <span>{formatarDecimal(resultado.areaExibicao, 2)} m²</span>
      </div>
      <div>
        <span>Preço por m²</span>
        <span>{formatarMoeda(precoM2)}</span>
      </div>
      <div className="big">
        <span>Valor do vidro</span>
        <span>{formatarMoeda(resultado.valor)}</span>
      </div>
    </div>
  );
}
