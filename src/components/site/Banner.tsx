import Image from "next/image";
import { conteudo } from "@/config/conteudo";
import type { ReactNode } from "react";

/** O botão "Pedir orçamento" depende dos contatos do ambiente e chega como `orcamento`. */
export default function Banner({ orcamento }: { orcamento?: ReactNode }) {
  return (
    <section className="s-hero" id="topo">
      <div className="s-hero-txt">
        <span className="s-tag">{conteudo.banner.etiqueta}</span>
        <h1>
          Tudo em vidros <em>em um só lugar</em>
        </h1>
        <p>{conteudo.banner.apoio}</p>
        <div className="s-cta">
          <a href="#servicos" className="s-btn">
            Conhecer os serviços
          </a>
          {orcamento}
        </div>
      </div>
      <div className="s-hero-art" aria-hidden="true">
        <div className="s-pane p1" />
        <div className="s-pane p2" />
        <div className="s-pane p3" />
        <Image src="/logo.png" alt="" width={150} height={150} preload />
      </div>
    </section>
  );
}
