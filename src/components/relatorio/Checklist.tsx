import { contador, type Etapa } from "@/lib/guiaObra/tipos";

type Props = {
  titulo: string;
  etapas: Etapa[];
  concluidas: number;
  total: number;
  somenteLeitura?: boolean;
  onMarcar: (etapaId: number, concluida: boolean) => void;
};

/** Lista de etapas com caixa de marcar de alvo confortável, texto riscado ao concluir e contador "X de Y concluídos". */
export default function Checklist({ titulo, etapas, concluidas, total, somenteLeitura = false, onMarcar }: Props) {
  return (
    <section className="card checklist" aria-label={titulo}>
      <h3>{titulo}</h3>
      <p className="checklist-contador" aria-live="polite">
        {contador(concluidas, total)}
      </p>
      <ul className="checklist-lista">
        {etapas.map((e) => (
          <li key={e.id}>
            <label className={`checklist-item${e.concluida ? " feito" : ""}`}>
              <input
                type="checkbox"
                checked={e.concluida}
                disabled={somenteLeitura}
                onChange={(ev) => onMarcar(e.id, ev.target.checked)}
              />
              <span className="checklist-texto">{e.descricao}</span>
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}
