import { formatarDecimal } from "@/lib/decimal";
import { listaDeCorte, type EntradaListaCorte } from "@/lib/esquadria/listaCorte";

/** Vão de exemplo da prévia, em cm (FR-008). */
export const VAO_EXEMPLO = { larguraCm: "200", alturaCm: "120" } as const;

type Props = Omit<EntradaListaCorte, "larguraCm" | "alturaCm" | "quantidade">;

/** Tabela de peças da lista de corte para o vão de exemplo de 200 por 120 cm, calculada no aparelho. */
export default function PreviaListaCorte(p: Props) {
  const linhas = listaDeCorte({ ...VAO_EXEMPLO, ...p, quantidade: 1 });
  return (
    <div className="previa-corte">
      <label>Prévia da lista de corte (vão exemplo 200 × 120 cm)</label>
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
          {linhas.map((l) => (
            <tr key={l.peca}>
              <td>{l.peca}</td>
              <td>{l.quantidade}</td>
              <td>{l.medida === null ? <span className="campo-erro">{l.aviso}</span> : `${formatarDecimal(l.medida, 1)} cm`}</td>
              <td>
                <span className={`pill ${l.angulo.startsWith("45") ? "p-blue" : "p-ok"}`}>{l.angulo}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
