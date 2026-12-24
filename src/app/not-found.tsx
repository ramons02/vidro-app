import Link from "next/link";

export default function NaoEncontrado() {
  return (
    <main className="nao-encontrado">
      <h1>Página não encontrada</h1>
      <p>O endereço que você abriu não existe ou foi movido.</p>
      <Link href="/" className="nao-encontrado-btn">
        Voltar ao site
      </Link>
    </main>
  );
}
