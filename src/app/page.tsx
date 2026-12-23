import Link from "next/link";

export default function Home() {
  return (
    <main className="home">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo-completa-branca.png" alt="Arte Vidros, tudo em vidros em um só lugar" />
      <p>O site institucional chega em breve.</p>
      <Link href="/sistema" className="home-btn">
        Entrar
      </Link>
    </main>
  );
}
