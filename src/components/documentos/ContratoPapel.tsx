import { formatarMoeda } from "@/lib/decimal";
import { dataBr, type Contrato } from "@/lib/documentos/tipos";

/** O contrato como papel: texto já preenchido pela API e valores prontos; o app só exibe. */
export default function ContratoPapel({ contrato }: { contrato: Contrato }) {
  const clausulas = contrato.texto.split("\n").filter((l) => l.trim() !== "");
  return (
    <article className="folha papel" aria-label={`Contrato do orçamento ${contrato.numeroOrcamento}`}>
      <h4>{contrato.titulo}</h4>
      <p>
        <b>Contratada:</b> {contrato.contratada}
      </p>
      <p>
        <b>Contratante:</b> {contrato.contratante}
      </p>
      {contrato.contratanteComplemento && <p className="papel-complemento">{contrato.contratanteComplemento}</p>}
      {clausulas.map((c, i) => (
        <p key={i}>{c}</p>
      ))}
      <dl className="papel-dados">
        <dt>Valor total</dt>
        <dd>{formatarMoeda(contrato.valorTotal)}</dd>
        <dt>Entrada ({semZeros(contrato.entradaPercentual)}%)</dt>
        <dd>{formatarMoeda(contrato.valorEntrada)}</dd>
        <dt>Restante</dt>
        <dd>{formatarMoeda(contrato.valorRestante)}</dd>
        <dt>Prazo</dt>
        <dd>{contrato.prazoDiasUteis} dias úteis</dd>
        <dt>Garantia</dt>
        <dd>{contrato.garantiaMeses} meses</dd>
      </dl>
      <p className="papel-data">Emitido em {dataBr(contrato.emitidoEm)}</p>
    </article>
  );
}

/** "50.00" vira "50"; "33.50" vira "33,5". */
function semZeros(v: string): string {
  return v.includes(".") ? v.replace(/0+$/, "").replace(/\.$/, "").replace(".", ",") : v;
}
