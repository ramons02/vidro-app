import Image from "next/image";
import Link from "next/link";

const MENU = [
  ["Serviços", "#servicos"],
  ["Como atendemos", "#como"],
  ["Esquadrias", "#esquadria"],
] as const;

export default function Cabecalho() {
  return (
    <header className="s-head">
      <a className="s-brand" href="#topo">
        <Image src="/logo.png" alt="" width={36} height={36} />
        <span>Arte Vidros</span>
      </a>
      <nav aria-label="Principal" className="s-menu">
        {MENU.map(([nome, ancora]) => (
          <a key={ancora} href={ancora}>
            {nome}
          </a>
        ))}
      </nav>
      <Link href="/sistema" className="s-btn s-btn-sm">
        Entrar
      </Link>
    </header>
  );
}
