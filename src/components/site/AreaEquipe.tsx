import Link from "next/link";
import { conteudo } from "@/config/conteudo";

export default function AreaEquipe() {
  return (
    <section className="s-final" id="equipe">
      <h2>{conteudo.equipe.titulo}</h2>
      <p>{conteudo.equipe.texto}</p>
      <Link href="/sistema" className="s-btn s-btn-light">
        Entrar
      </Link>
    </section>
  );
}
