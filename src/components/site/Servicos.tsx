import Icone from "@/components/Icone";
import { conteudo } from "@/config/conteudo";

export default function Servicos() {
  const { titulo, apoio, itens } = conteudo.servicos;
  return (
    <section className="s-sec" id="servicos">
      <h2>{titulo}</h2>
      <p className="s-lead">{apoio}</p>
      <div className="s-grid">
        {itens.map((s) => (
          <article key={s.titulo} className="s-card">
            <span className="s-ic">
              <Icone nome={s.icone} />
            </span>
            <h3>{s.titulo}</h3>
            <p>{s.descricao}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
