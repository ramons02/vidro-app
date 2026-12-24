import { formatarMoeda } from "@/lib/decimal";
import { dataBr, type Recibo } from "@/lib/documentos/tipos";

/** O recibo como papel. Cancelado aparece marcado; o número nunca é reaproveitado. */
export default function ReciboPapel({ recibo }: { recibo: Recibo }) {
  return (
    <article className={`folha papel${recibo.ativo ? "" : " cancelado"}`}>
      <h4>
        Recibo nº {recibo.numero}
        {!recibo.ativo && <span className="pill p-bad papel-selo">Cancelado</span>}
      </h4>
      <p>
        Recebi de <b>{recibo.clienteNome}</b> a importância de <b>{formatarMoeda(recibo.valor)}</b>, referente a {recibo.referencia} do orçamento nº {recibo.numeroOrcamento}.
      </p>
      <p className="papel-data">Data do recebimento: {dataBr(recibo.dataRecebimento)}</p>
      <p className="papel-assina">Arte Vidros</p>
    </article>
  );
}
