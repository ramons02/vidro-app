import { lerMedidaCalc } from "@/lib/calculadora/entrada";

type Props = { larguraCm: string; alturaCm: string };

const CAIXA_L = 80;
const CAIXA_A = 58;

/** Desenho proporcional da peça de vidro: a razão entre largura e altura é a das medidas digitadas. */
export default function DesenhoPeca({ larguraCm, alturaCm }: Props) {
  const l = lerMedidaCalc(larguraCm, "largura");
  const a = lerMedidaCalc(alturaCm, "altura");
  const valido = l.ok && a.ok;
  const razao = valido ? Number(l.valor) / Number(a.valor) : CAIXA_L / CAIXA_A;
  let w = CAIXA_L;
  let h = w / razao;
  if (h > CAIXA_A) {
    h = CAIXA_A;
    w = h * razao;
  }
  const x = (100 - w) / 2;
  const y = (70 - h) / 2;
  return (
    <svg viewBox="0 0 100 70" aria-hidden="true" className="desenho-peca" data-valido={valido}>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx="1.5"
        fill="#e3f6fb"
        stroke="#27b4d8"
        strokeWidth="1.5"
        strokeDasharray={valido ? undefined : "3 2"}
        data-parte="peca"
      />
      <path d={`M${x + 4} ${y + h - 4}L${x + Math.min(w, h) * 0.45} ${y + 4}`} stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}
