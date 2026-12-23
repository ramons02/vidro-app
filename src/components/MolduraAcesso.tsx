import Link from "next/link";

/** Moldura das telas de acesso fora do sistema (recuperar e redefinir senha): marca à esquerda, conteúdo à direita. */
export default function MolduraAcesso({ children }: { children: React.ReactNode }) {
  return (
    <div className="login">
      <div className="login-brand">
        <Link href="/" className="back">
          ← Voltar ao site
        </Link>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className="full"
          src="/logo-completa-branca.png"
          alt="Arte Vidros, tudo em vidros em um só lugar"
        />
      </div>
      <div className="login-form">{children}</div>
    </div>
  );
}
