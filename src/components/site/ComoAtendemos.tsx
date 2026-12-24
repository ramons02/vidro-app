import { conteudo } from "@/config/conteudo";

export default function ComoAtendemos() {
  const { titulo, passos } = conteudo.atendimento;
  return (
    <section className="s-sec s-alt" id="como">
      <h2>{titulo}</h2>
      <div className="s-steps">
        {passos.map((p, i) => (
          <div key={p.titulo} className="s-step">
            <b aria-hidden="true">{i + 1}</b>
            <h3>{p.titulo}</h3>
            <p>{p.descricao}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
