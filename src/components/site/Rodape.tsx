import Image from "next/image";
import { conteudo } from "@/config/conteudo";
import { formatarTelefone, type ContatosSite } from "@/config/contatos";

export default function Rodape({ contatos }: { contatos: ContatosSite }) {
  return (
    <footer className="s-foot">
      <div className="s-foot-marca">
        <Image src="/logo.png" alt="" width={26} height={26} />
        <span>
          {conteudo.slogan} · © {new Date().getFullYear()} Arte Vidros
        </span>
      </div>
      {(contatos.endereco || contatos.telefone) && (
        <div className="s-foot-contato">
          {contatos.endereco && <address>{contatos.endereco}</address>}
          {contatos.telefone && <a href={`tel:+55${contatos.telefone}`}>{formatarTelefone(contatos.telefone)}</a>}
        </div>
      )}
    </footer>
  );
}
