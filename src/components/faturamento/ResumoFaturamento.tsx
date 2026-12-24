import { formatarMoeda } from "@/lib/decimal";
import { formatarData } from "@/lib/estoque/datas";
import { larguraBarra, percentualBr, textoAviso } from "@/lib/faturamento/formato";
import { MSG_FAT, type Faturamento } from "@/lib/faturamento/tipos";

/**
 * Faturamento do ano contra o limite do MEI (HU-31). Todos os valores chegam calculados pela API; aqui só se exibem.
 * A largura da barra é só desenho e nunca passa de 100%.
 */
export default function ResumoFaturamento({ f }: { f: Faturamento }) {
  const aviso = textoAviso(f);
  const largura = larguraBarra(f.percentual);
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
      {f.mesesProporcionais !== null && (
        <p className="fat-nota">
          Limite proporcional de {f.mesesProporcionais} {f.mesesProporcionais === 1 ? "mês" : "meses"} (ano de abertura), sobre o
          limite anual de {formatarMoeda(f.limiteAnual)}.
        </p>
      )}
      {f.vigenciaInicio && <p className="fat-nota">Limite vigente desde {formatarData(f.vigenciaInicio)}.</p>}
      <p className="fat-nota">{MSG_FAT.criterio}</p>
      <p className="fat-nota">{MSG_FAT.interno}</p>
    </>
  );
}
