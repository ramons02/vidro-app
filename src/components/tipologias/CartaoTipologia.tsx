import { ROTULO_CATEGORIA, type Tipologia } from "@/lib/tipologias/tipos";
import DesenhoTipologia from "./DesenhoTipologia";

type Props = {
  tipologia: Tipologia;
  onUsar: (id: number) => void;
  /** Ação extra só das tipologias próprias (exclusão, HU-09). */
  extra?: React.ReactNode;
};

export default function CartaoTipologia({ tipologia: t, onUsar, extra }: Props) {
  return (
    <article className="tip" aria-label={t.nome}>
      <DesenhoTipologia categoria={t.categoria} folhas={t.folhas} modelo={t.modelo} />
      <h3 className="tip-nome">{t.nome}</h3>
      <small>
        {ROTULO_CATEGORIA[t.categoria]}
        {t.propria && <span className="pill p-blue tip-minha">Minha</span>}
      </small>
      <button type="button" className="btn ghost block tip-usar" onClick={() => onUsar(t.id)}>
        Usar
      </button>
      {extra}
    </article>
  );
}
