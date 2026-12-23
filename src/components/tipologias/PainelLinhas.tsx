import Link from "next/link";
import { formatarDecimal, formatarMoeda } from "@/lib/decimal";
import type { LinhaAluminio } from "@/lib/linhas/tipos";
import { MSG_TIPOLOGIAS } from "@/lib/tipologias/tipos";

/** Linhas de perfil ativas, mostradas acima dos cartões no filtro Alumínio (somente leitura). */
export default function PainelLinhas({ linhas }: { linhas: LinhaAluminio[] }) {
  const ativas = linhas.filter((l) => l.ativo);
  return (
    <section className="card painel-linhas" aria-label="Linhas de alumínio">
      <h3>Linhas de perfil</h3>
      {ativas.length === 0 ? (
        <>
          <p className="vazio">{MSG_TIPOLOGIAS.semLinhas}</p>
          <Link href="/sistema/linhas-aluminio" className="btn ghost block">
            Configurar linhas
          </Link>
        </>
      ) : (
        <ul className="lista-linhas">
          {ativas.map((l) => (
            <li key={l.id}>
              <b>{l.nome}</b>
              <span>
                {formatarMoeda(l.precoMetro)} por metro, trespasse {formatarDecimal(l.trespasseCm, 1)} cm, desconto{" "}
                {formatarDecimal(l.descontoAlturaCm, 1)} cm
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
