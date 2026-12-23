import { formatarDecimal } from "@/lib/decimal";

export type LinhaTabelaCorte = { peca: string; quantidade: number; medidaCm: string; anguloGraus: number };

/** "45" vira "45° / 45°": as duas pontas da peça têm o mesmo ângulo. */
function rotuloAngulo(graus: number): string {
  return `${graus}° / ${graus}°`;
}

/** Lista de corte: peça, quantidade total, medida e ângulo em pílulas (azul para 45°, verde para 90°). Cabe em 320 px. */
export default function TabelaCorte({ cortes }: { cortes: LinhaTabelaCorte[] }) {
  return (
    <table className="cut">
      <thead>
        <tr>
          <th>Peça</th>
          <th>Qtd</th>
          <th>Medida</th>
          <th>Ângulo</th>
        </tr>
      </thead>
      <tbody>
        {cortes.map((c) => (
          <tr key={`${c.peca}-${c.anguloGraus}`}>
            <td>{c.peca}</td>
            <td>{c.quantidade}</td>
            <td>{formatarDecimal(c.medidaCm, 1)} cm</td>
            <td>
              <span className={`pill ${c.anguloGraus === 45 ? "p-blue" : "p-ok"}`}>{rotuloAngulo(c.anguloGraus)}</span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
