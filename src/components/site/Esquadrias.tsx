import Image from "next/image";
import { conteudo } from "@/config/conteudo";

export default function Esquadrias() {
  const { titulo, texto, beneficios } = conteudo.esquadrias;
  return (
    <section className="s-sec s-split" id="esquadria">
      <div>
        <h2>{titulo}</h2>
        <p className="s-lead">{texto}</p>
        <ul className="s-list">
          {beneficios.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
      </div>
      <div className="s-card s-marca">
        <Image
          src="/logo-completa-branca.png"
          alt="Arte Vidros, tudo em vidros em um só lugar"
          width={786}
          height={346}
          sizes="(max-width: 820px) 80vw, 340px"
        />
      </div>
    </section>
  );
}
