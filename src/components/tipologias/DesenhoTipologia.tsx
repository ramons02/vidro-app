import type { CategoriaTipologia, ModeloTipologia } from "@/lib/tipologias/tipos";

type Props = { categoria: CategoriaTipologia; folhas: number; modelo: ModeloTipologia };

const X0 = 10;
const Y0 = 6;
const LARGURA = 80;
const ALTURA = 58;

/** Desenho gerado do modelo e do número de folhas (1 a 8); contorno mais grosso em alumínio. */
export default function DesenhoTipologia({ categoria, folhas, modelo }: Props) {
  const n = Math.min(8, Math.max(1, Math.trunc(folhas) || 1));
  const aluminio = categoria === "ALUMINIO";
  const divisorias = Array.from({ length: n - 1 }, (_, i) => X0 + (LARGURA / n) * (i + 1));
  return (
    <svg
      viewBox="0 0 100 70"
      aria-hidden="true"
      className="desenho"
      data-modelo={modelo}
      data-folhas={n}
      data-categoria={categoria}
    >
      <rect
        x={X0}
        y={Y0}
        width={LARGURA}
        height={ALTURA}
        rx="2"
        fill="#e3f6fb"
        stroke={aluminio ? "#100072" : "#27b4d8"}
        strokeWidth={aluminio ? 3 : 1.5}
        data-parte="contorno"
      />
      {divisorias.map((x) => (
        <line key={x} x1={x} y1={Y0} x2={x} y2={Y0 + ALTURA} stroke="#27b4d8" strokeWidth="1.5" data-parte="divisoria" />
      ))}
      {modelo === "PORTA" && <circle cx={X0 + LARGURA - 8} cy={Y0 + ALTURA / 2} r="2" fill="#100072" data-parte="macaneta" />}
      {modelo === "BOX" && (
        <line x1={X0} y1={Y0 + 12} x2={X0 + LARGURA} y2={Y0 + 12} stroke="#100072" strokeWidth="2" data-parte="trilho" />
      )}
      {modelo === "VIDRO_FIXO" && (
        <path d={`M${X0 + 10} ${Y0 + ALTURA - 8}L${X0 + 30} ${Y0 + 8}`} stroke="#fff" strokeWidth="3" data-parte="reflexo" />
      )}
    </svg>
  );
}
