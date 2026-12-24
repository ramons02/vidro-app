import { formatarDecimal, formatarMoeda } from "@/lib/decimal";
import { larguraBarra, percentualBr, textoAviso } from "@/lib/faturamento/formato";
import { MSG_FAT, type Faturamento } from "@/lib/faturamento/tipos";

/**
 * Faturamento do ano contra o limite do MEI (HU-31). Todos os valores chegam calculados pela API; aqui só se exibem.
 * A largura da barra é só desenho e nunca passa de 100%.
 */
export default function ResumoFaturamento({ f }: { f: Faturamento }) {
  const aviso = textoAviso(f);
  const largura = larguraBarra(f.percentual);
  const sem = f.semDataConclusao;
  return (
    <>
      <p className="fat-valor">
        <b>{formatarMoeda(f.faturamento)}</b>
      </p>
      <p className="fat-linha">
        Limite de {formatarMoeda(f.limite)} · <span className="fat-pct">{percentualBr(f.percentual)}</span> usado
      </p>
      <div
        className={`fat-barra${f.aviso === "ULTRAPASSADO" ? " fat-barra-erro" : f.aviso === "ATENCAO" ? " fat-barra-atencao" : ""}`}
        role="progressbar"
        aria-label="Faturamento do limite"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={largura}
        aria-valuetext={percentualBr(f.percentual)}
      >
        <span style={{ width: `${largura}%` }} />
      </div>
      <p className="fat-linha">
        {f.aviso === "ULTRAPASSADO" ? `Excedente de ${formatarMoeda(f.excedente)}` : `Faltam ${formatarMoeda(f.restante)}`}
      </p>
      {f.limiteHerdadoDe !== null && (
        <p className="fat-nota">
          Limite de {f.limiteHerdadoDe} ({f.ano} ainda não tem limite próprio).
        </p>
      )}
      {aviso && (
        <div className={f.aviso === "ULTRAPASSADO" ? "erro" : "aviso"} role={f.aviso === "ULTRAPASSADO" ? "alert" : "status"}>
          {aviso}
        </div>
      )}
      {sem.quantidade > 0 && (
        <p className="fat-nota">
          {sem.quantidade === 1 ? "1 obra aprovada" : `${formatarDecimal(String(sem.quantidade), 0)} obras aprovadas`} sem data de
          conclusão, {formatarMoeda(sem.valor)}, fora do total.
        </p>
      )}
      <p className="fat-nota">{MSG_FAT.interno}</p>
    </>
  );
}
