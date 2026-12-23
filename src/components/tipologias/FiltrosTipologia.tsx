import { FILTROS, type Filtro } from "@/lib/tipologias/filtros";

type Props = { valor: Filtro; onMudar: (f: Filtro) => void };

/** Chips de categoria; quebram linha em vez de rolar na horizontal. */
export default function FiltrosTipologia({ valor, onMudar }: Props) {
  return (
    <div className="chips" role="group" aria-label="Categoria">
      {FILTROS.map((f) => (
        <button
          key={f.valor}
          type="button"
          className={f.valor === valor ? "on" : ""}
          aria-pressed={f.valor === valor}
          onClick={() => onMudar(f.valor)}
        >
          {f.rotulo}
        </button>
      ))}
    </div>
  );
}
