import { formatarDecimal, formatarMoeda } from "@/lib/decimal";
import type { ResultadoOrcamento } from "@/lib/orcamentos/calculo";

type Props = { totais: ResultadoOrcamento; percentual: string };

/** "15.00" vira "15"; "12.50" vira "12,5": o percentual como o administrador o digitou. */
function rotuloPercentual(p: string): string {
  const [i, f = ""] = p.split(".");
  const frac = f.replace(/0+$/, "");
  return frac ? `${i},${frac}` : i;
}

/** Resumo: área total, valor dos itens, instalação e total, calculados no aparelho. */
export default function ResumoOrcamento({ totais, percentual }: Props) {
  return (
    <div className="total" role="group" aria-label="Resumo do orçamento">
      <div>
        <span>Área total</span>
        <span>{formatarDecimal(totais.areaTotalExibicao, 2)} m²</span>
      </div>
      <div>
        <span>Valor dos itens</span>
        <span>{formatarMoeda(totais.valorItens)}</span>
      </div>
      <div>
        <span>Instalação ({rotuloPercentual(percentual)}%)</span>
        <span>{formatarMoeda(totais.instalacao)}</span>
      </div>
      {Number(totais.desconto) > 0 && (
        <div>
          <span>Desconto</span>
          <span>- {formatarMoeda(totais.desconto)}</span>
        </div>
      )}
      <div className="big">
        <span>Total</span>
        <span>{formatarMoeda(totais.total)}</span>
      </div>
    </div>
  );
}
