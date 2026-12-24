import { cm1Br, decimos, resumoBarra, type BarraCorte as Barra } from "@/lib/planoCorte/tipos";

/**
 * Desenho proporcional de uma barra (CA-3): cada peça e a sobra ocupam a largura da barra em proporção à medida,
 * sem larguras fixas, então cabem em qualquer tela. A proporção vem de `flex-grow` em décimos de cm (inteiros).
 */
export default function BarraCorte({ barra }: { barra: Barra }) {
  return (
    <div className="corte-barra">
      <div className="corte-desenho" role="img" aria-label={resumoBarra(barra)}>
        {barra.pecas.map((p, i) => (
          <span key={i} className="corte-uso" style={{ flexGrow: decimos(p.medidaCm) }} title={`${p.peca}: ${cm1Br(p.medidaCm)} cm`} />
        ))}
        <span className="corte-sobra" style={{ flexGrow: decimos(barra.sobraCm) }} />
      </div>
      <p className="corte-resumo">{resumoBarra(barra)}</p>
    </div>
  );
}
